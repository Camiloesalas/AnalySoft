'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  buildNeuronNodes,
  buildWeightedSynapses,
  computeNeuralLayout,
  propagateImpact,
  type NeuralGraphModel,
  type NeuralLayoutMode,
  type SynapseDirection,
} from '@analysoft/core';
import type { GraphNode, ProjectGraph } from '@analysoft/types';
import { useNodeFilter } from '@/hooks/useNodeFilter';
import { NeuralJourneyBar } from './NeuralJourneyBar';
import { NeuralOverlay } from './NeuralOverlay';
import type { NeuralColorMode } from './neural-theme';
import { useNeuralCanvas } from './useNeuralCanvas';

interface NeuralMapViewerProps {
  graph: ProjectGraph;
  selectedNodeId: string | null;
  onSelectNode: (node: GraphNode | null) => void;
  isActive: boolean;
}

interface JourneyHistoryState {
  entries: string[];
  index: number;
}

export function NeuralMapViewer({
  graph,
  selectedNodeId,
  onSelectNode,
  isActive,
}: NeuralMapViewerProps) {
  const [layoutMode, setLayoutMode] = useState<NeuralLayoutMode>('journey');
  const [direction, setDirection] = useState<SynapseDirection>('both');
  const [colorMode, setColorMode] = useState<NeuralColorMode>('health');
  const [pulsesEnabled, setPulsesEnabled] = useState(true);
  const [autoFollow, setAutoFollow] = useState(true);
  const [history, setHistory] = useState<JourneyHistoryState>({ entries: [], index: -1 });

  const { filterTier, setFilterTier, applyFilter } = useNodeFilter();

  const filteredGraph = useMemo<ProjectGraph>(() => {
    const visibleNodes = applyFilter(graph.nodes);
    const visibleSet = new Set(visibleNodes.map((n) => n.id));
    const visibleEdges = graph.edges.filter(
      (e) => visibleSet.has(e.source) && visibleSet.has(e.target),
    );
    return { ...graph, nodes: visibleNodes, edges: visibleEdges };
  }, [graph, applyFilter]);

  // Step 1: Compute synapses & PageRank centrality ONCE per filtered graph (never on neuron clicks)
  const topology = useMemo(() => {
    const synapses = buildWeightedSynapses(filteredGraph.nodes, filteredGraph.edges);
    const neurons = buildNeuronNodes(filteredGraph.nodes, synapses);
    const neuronMap = new Map(neurons.map((n) => [n.node.id, n]));
    return { neurons, neuronMap, synapses };
  }, [filteredGraph]);

  // On large graphs (> 150 nodes), keep a stable journey layout so clicking a neuron never freezes the UI
  const layoutFocusNodeId =
    layoutMode === 'journey' && topology.neurons.length <= 150 ? selectedNodeId : null;

  const model = useMemo<NeuralGraphModel>(() => {
    const { positions, bounds } = computeNeuralLayout(
      topology.neurons,
      topology.synapses,
      layoutMode,
      { focusNodeId: layoutFocusNodeId },
    );
    return { ...topology, positions, bounds };
  }, [topology, layoutMode, layoutFocusNodeId]);

  const propagation = useMemo(() => {
    if (!selectedNodeId) return null;
    return propagateImpact(selectedNodeId, model.neurons, model.synapses, { direction });
  }, [selectedNodeId, model.neurons, model.synapses, direction]);

  // Keep breadcrumb trail synchronized with external or internal node selection
  const { activeTrail, activeIndex } = useMemo(() => {
    if (!selectedNodeId || !model.neuronMap.has(selectedNodeId)) {
      return { activeTrail: [] as string[], activeIndex: -1 };
    }
    const validEntries = history.entries.filter((id) => model.neuronMap.has(id));
    const clampedIdx = Math.min(history.index, validEntries.length - 1);
    if (clampedIdx >= 0 && validEntries[clampedIdx] === selectedNodeId) {
      return { activeTrail: validEntries, activeIndex: clampedIdx };
    }
    const base = clampedIdx >= 0 ? validEntries.slice(0, clampedIdx + 1) : [];
    const merged = [...base, selectedNodeId].slice(-12);
    return { activeTrail: merged, activeIndex: merged.length - 1 };
  }, [selectedNodeId, history, model.neuronMap]);

  const handleSelectWithJourney = useCallback(
    (node: GraphNode | null) => {
      if (!node) {
        setHistory({ entries: [], index: -1 });
        onSelectNode(null);
        return;
      }
      setHistory((prev) => {
        const prefix = prev.index >= 0 ? prev.entries.slice(0, prev.index + 1) : [];
        if (prefix[prefix.length - 1] === node.id) return prev;
        const nextEntries = [...prefix, node.id].slice(-12);
        return { entries: nextEntries, index: nextEntries.length - 1 };
      });
      onSelectNode(node);
    },
    [onSelectNode],
  );

  const handleHopTo = useCallback(
    (nodeId: string) => {
      const target = model.neuronMap.get(nodeId)?.node ?? null;
      if (target) handleSelectWithJourney(target);
    },
    [model.neuronMap, handleSelectWithJourney],
  );

  const handleJumpToHistoryIndex = useCallback(
    (idx: number) => {
      const targetId = activeTrail[idx];
      if (!targetId) return;
      const target = model.neuronMap.get(targetId)?.node ?? null;
      if (!target) return;
      setHistory({ entries: [...activeTrail], index: idx });
      onSelectNode(target);
    },
    [activeTrail, model.neuronMap, onSelectNode],
  );

  const canGoBack = activeIndex > 0;
  const canGoForward = activeIndex >= 0 && activeIndex < activeTrail.length - 1;

  const handleBack = useCallback(() => {
    if (canGoBack) handleJumpToHistoryIndex(activeIndex - 1);
  }, [canGoBack, activeIndex, handleJumpToHistoryIndex]);

  const handleForward = useCallback(() => {
    if (canGoForward) handleJumpToHistoryIndex(activeIndex + 1);
  }, [canGoForward, activeIndex, handleJumpToHistoryIndex]);

  const { containerRef, canvasRef, tooltip, fitView, flyToNode, handleZoomButton, canvasHandlers } =
    useNeuralCanvas({
      model,
      layoutMode,
      colorMode,
      selectedNodeId,
      propagation,
      pulsesEnabled,
      isActive,
      trailIds: activeTrail.slice(0, activeIndex + 1),
      autoFollow,
      onSelectNode: handleSelectWithJourney,
    });

  const handleResetJourney = useCallback(() => {
    setHistory({ entries: [], index: -1 });
    onSelectNode(null);
    fitView();
  }, [onSelectNode, fitView]);

  // Keyboard shortcuts: Alt+Left (back), Alt+Right (forward), Esc (exit focus)
  useEffect(() => {
    if (!isActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        handleBack();
      } else if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        handleForward();
      } else if (e.key === 'Escape' && selectedNodeId) {
        handleResetJourney();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isActive, selectedNodeId, handleBack, handleForward, handleResetJourney]);

  const selectedNeuron = selectedNodeId ? (model.neuronMap.get(selectedNodeId) ?? null) : null;

  const { upstreamNeighbors, downstreamNeighbors } = useMemo(() => {
    if (!selectedNodeId) return { upstreamNeighbors: [], downstreamNeighbors: [] };
    const up = model.synapses
      .filter((s) => s.target === selectedNodeId && s.source !== selectedNodeId)
      .sort((a, b) => b.normalizedWeight - a.normalizedWeight)
      .map((s) => ({
        id: s.source,
        label: s.source.split('/').pop() ?? s.source,
        weight: s.normalizedWeight,
        isCircular: s.isCircular,
      }));
    const down = model.synapses
      .filter((s) => s.source === selectedNodeId && s.target !== selectedNodeId)
      .sort((a, b) => b.normalizedWeight - a.normalizedWeight)
      .map((s) => ({
        id: s.target,
        label: s.target.split('/').pop() ?? s.target,
        weight: s.normalizedWeight,
        isCircular: s.isCircular,
      }));
    return { upstreamNeighbors: up, downstreamNeighbors: down };
  }, [selectedNodeId, model.synapses]);

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden bg-[#030712]">
      <canvas
        ref={canvasRef}
        data-testid="neural-canvas"
        {...canvasHandlers}
        className="block w-full h-full cursor-grab active:cursor-grabbing"
      />

      <NeuralOverlay
        neuronCount={model.neurons.length}
        synapseCount={model.synapses.length}
        direction={direction}
        onDirectionChange={setDirection}
        layoutMode={layoutMode}
        onLayoutModeChange={setLayoutMode}
        colorMode={colorMode}
        onColorModeChange={setColorMode}
        pulsesEnabled={pulsesEnabled}
        onTogglePulses={() => setPulsesEnabled((prev) => !prev)}
        autoFollow={autoFollow}
        onToggleAutoFollow={() => setAutoFollow((prev) => !prev)}
        filterTier={filterTier}
        onFilterTierChange={setFilterTier}
        propagation={propagation}
        onZoomIn={() => handleZoomButton(1.22)}
        onZoomOut={() => handleZoomButton(0.82)}
        onFitView={fitView}
        tooltip={tooltip}
      />

      <NeuralJourneyBar
        selectedNeuron={selectedNeuron}
        trailIds={activeTrail}
        historyIndex={activeIndex}
        canGoBack={canGoBack}
        canGoForward={canGoForward}
        upstreamNeighbors={upstreamNeighbors}
        downstreamNeighbors={downstreamNeighbors}
        onHopTo={handleHopTo}
        onJumpToHistoryIndex={handleJumpToHistoryIndex}
        onBack={handleBack}
        onForward={handleForward}
        onCenterCurrent={() => selectedNodeId && flyToNode(selectedNodeId)}
        onResetJourney={handleResetJourney}
      />
    </div>
  );
}
