'use client';

import React, { useMemo, useState } from 'react';
import {
  buildNeuralGraphModel,
  propagateImpact,
  type NeuralLayoutMode,
  type SynapseDirection,
} from '@analysoft/core';
import type { GraphNode, ProjectGraph } from '@analysoft/types';
import { useNodeFilter } from '@/hooks/useNodeFilter';
import { NeuralOverlay } from './NeuralOverlay';
import type { NeuralColorMode } from './neural-theme';
import { useNeuralCanvas } from './useNeuralCanvas';

interface NeuralMapViewerProps {
  graph: ProjectGraph;
  selectedNodeId: string | null;
  onSelectNode: (node: GraphNode | null) => void;
  isActive: boolean;
}

export function NeuralMapViewer({
  graph,
  selectedNodeId,
  onSelectNode,
  isActive,
}: NeuralMapViewerProps) {
  const [layoutMode, setLayoutMode] = useState<NeuralLayoutMode>('layered');
  const [direction, setDirection] = useState<SynapseDirection>('both');
  const [colorMode, setColorMode] = useState<NeuralColorMode>('health');
  const [pulsesEnabled, setPulsesEnabled] = useState(true);

  const { filterTier, setFilterTier, applyFilter } = useNodeFilter();

  const filteredGraph = useMemo<ProjectGraph>(() => {
    const visibleNodes = applyFilter(graph.nodes);
    const visibleSet = new Set(visibleNodes.map((n) => n.id));
    const visibleEdges = graph.edges.filter(
      (e) => visibleSet.has(e.source) && visibleSet.has(e.target),
    );
    return { ...graph, nodes: visibleNodes, edges: visibleEdges };
  }, [graph, applyFilter]);

  const model = useMemo(
    () => buildNeuralGraphModel(filteredGraph, { layoutMode }),
    [filteredGraph, layoutMode],
  );

  const propagation = useMemo(() => {
    if (!selectedNodeId) return null;
    return propagateImpact(selectedNodeId, model.neurons, model.synapses, { direction });
  }, [selectedNodeId, model.neurons, model.synapses, direction]);

  const { containerRef, canvasRef, tooltip, fitView, handleZoomButton, canvasHandlers } =
    useNeuralCanvas({
      model,
      layoutMode,
      colorMode,
      selectedNodeId,
      propagation,
      pulsesEnabled,
      isActive,
      onSelectNode,
    });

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
        filterTier={filterTier}
        onFilterTierChange={setFilterTier}
        propagation={propagation}
        onZoomIn={() => handleZoomButton(1.22)}
        onZoomOut={() => handleZoomButton(0.82)}
        onFitView={fitView}
        tooltip={tooltip}
      />
    </div>
  );
}
