'use client';

import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import type { ProjectGraph, GraphNode } from '@analysoft/types';
import { getCytoscapeStylesheet } from './graph-stylesheet';
import { buildCytoscapeElements } from './graph-elements-builder';
import { registerTooltipEvents } from './graph-tooltip-handler';
import {
  centerCyOnNode,
  focusCyOnRoot,
  highlightCyNeighbors,
  runIfCyAlive,
} from './graph-viewer-helpers';
import {
  resolveLayoutConfig,
  type GraphLayoutName,
  type GraphViewMode,
} from './graph-layout-configs';
import { GraphControlsOverlay } from './GraphControlsOverlay';
import { useNodeFilter } from '@/hooks/useNodeFilter';

interface GraphViewerProps {
  graph: ProjectGraph;
  onNodeSelect: (node: GraphNode | null) => void;
  selectedNodeId: string | null;
}

const DENSE_EDGE_THRESHOLD = 35;

export function GraphViewer({ graph, onNodeSelect, selectedNodeId }: GraphViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cyRef = useRef<any>(null);
  const selectedNodeRef = useRef<string | null>(selectedNodeId);

  const [layout, setLayout] = useState<GraphLayoutName>('dagre-lr');
  const [viewMode, setViewMode] = useState<GraphViewMode>('flow');
  const [cleanEdgesOverride, setCleanEdgesOverride] = useState<boolean | null>(null);
  const [focusNeighborsOnly, setFocusNeighborsOnly] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const { filterTier, filterRole, setFilterTier, applyFilter } = useNodeFilter();

  useEffect(() => {
    selectedNodeRef.current = selectedNodeId;
  }, [selectedNodeId]);

  const effectiveFocusOnly = focusNeighborsOnly && Boolean(selectedNodeId);

  const { visibleNodes, visibleEdgesCount } = useMemo(() => {
    const baseNodes = applyFilter(graph.nodes);
    let nodes = baseNodes;

    if (effectiveFocusOnly && selectedNodeId) {
      const neighborIds = new Set<string>([selectedNodeId]);
      for (const edge of graph.edges) {
        if (edge.source === selectedNodeId) neighborIds.add(edge.target);
        if (edge.target === selectedNodeId) neighborIds.add(edge.source);
      }
      const focused = baseNodes.filter((n) => neighborIds.has(n.id));
      if (focused.length > 0) nodes = focused;
    }

    const idSet = new Set(nodes.map((n) => n.id));
    const edgeCount = graph.edges.filter(
      (e) => e.source !== e.target && idSet.has(e.source) && idSet.has(e.target),
    ).length;

    return { visibleNodes: nodes, visibleEdgesCount: edgeCount };
  }, [graph, applyFilter, effectiveFocusOnly, selectedNodeId]);

  const cleanEdges = cleanEdgesOverride ?? visibleEdgesCount > DENSE_EDGE_THRESHOLD;
  const taxiDirection: 'rightward' | 'downward' =
    viewMode === 'flow' && layout === 'dagre-tb' ? 'downward' : 'rightward';

  useEffect(() => {
    if (!containerRef.current) return;

    let cancelled = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let cy: any;
    const tooltipEl = tooltipRef.current;

    Promise.all([import('cytoscape'), import('cytoscape-dagre')])
      .then(([cytoscapeModule, dagreModule]) => {
        if (cancelled || !containerRef.current) return;
        setInitError(null);
        const cytoscape = cytoscapeModule.default;
        try {
          cytoscape.use(dagreModule.default);
        } catch {
          // already registered
        }

        const elements = buildCytoscapeElements(graph, visibleNodes, viewMode);

        cy = cytoscape({
          container: containerRef.current,
          elements,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          layout: resolveLayoutConfig(viewMode, layout) as any,
          style: getCytoscapeStylesheet({ cleanEdges, taxiDirection }),
          pixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
          minZoom: 0.1,
          maxZoom: 4,
          wheelSensitivity: 0.2,
        });

        cyRef.current = cy;
        if (tooltipEl) registerTooltipEvents(cy, tooltipEl, containerRef.current);

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        cy.on('mouseover', 'node[!isParent]', (evt: any) => {
          if (!selectedNodeRef.current) {
            highlightCyNeighbors(cy, evt.target.data('fullPath'));
          }
        });

        cy.on('mouseout', 'node[!isParent]', () => {
          if (!selectedNodeRef.current) {
            highlightCyNeighbors(cy, null);
          }
        });

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        cy.on('tap', 'node[!isParent]', (evt: any) => {
          const nodeId = evt.target.data('fullPath');
          onNodeSelect(graph.nodes.find((n) => n.id === nodeId) ?? null);
          highlightCyNeighbors(cy, nodeId);
        });

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        cy.on('tap', (evt: any) => {
          if (evt.target === cy) {
            setFocusNeighborsOnly(false);
            onNodeSelect(null);
            highlightCyNeighbors(cy, null);
          }
        });

        cy.one('layoutstop', () => {
          if (cancelled || cy.destroyed()) return;
          const activeId = selectedNodeRef.current;
          if (activeId) {
            highlightCyNeighbors(cy, activeId);
            if (effectiveFocusOnly) {
              cy.fit(undefined, 70);
            } else {
              centerCyOnNode(cy, activeId);
            }
          } else {
            focusCyOnRoot(cy);
          }
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setInitError(err instanceof Error ? err.message : 'No se pudo inicializar el visor de nodos.');
        }
      });

    return () => {
      cancelled = true;
      if (tooltipEl) tooltipEl.style.opacity = '0';
      if (cyRef.current === cy) cyRef.current = null;
      cy?.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graph, visibleNodes, layout, viewMode, cleanEdges, taxiDirection, filterTier, filterRole]);

  useEffect(() => {
    highlightCyNeighbors(cyRef.current, selectedNodeId);
    if (!effectiveFocusOnly) {
      centerCyOnNode(cyRef.current, selectedNodeId);
    }
  }, [selectedNodeId, effectiveFocusOnly]);

  const handleFocusRoot = useCallback(() => runIfCyAlive(cyRef.current, (c) => focusCyOnRoot(c)), []);
  const handleFit = useCallback(() => runIfCyAlive(cyRef.current, (c) => c.fit(undefined, 55)), []);
  const handleZoomIn = useCallback(() => runIfCyAlive(cyRef.current, (c) => c.zoom(c.zoom() * 1.28)), []);
  const handleZoomOut = useCallback(() => runIfCyAlive(cyRef.current, (c) => c.zoom(c.zoom() * 0.78)), []);

  return (
    <div className="relative w-full h-full bg-[#030712] overflow-hidden">
      <div
        ref={tooltipRef}
        className="absolute z-50 pointer-events-none rounded-xl px-4 py-3 max-w-xs shadow-2xl border border-indigo-500/30 transition-opacity duration-150"
        style={{
          opacity: 0,
          background: 'rgba(15, 23, 42, 0.95)',
          backdropFilter: 'blur(12px)',
        }}
      />

      <GraphControlsOverlay
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        layout={layout}
        onLayoutChange={setLayout}
        filterTier={filterTier}
        onFilterTierChange={setFilterTier}
        cleanEdges={cleanEdges}
        onToggleCleanEdges={() => setCleanEdgesOverride(!cleanEdges)}
        hasSelection={Boolean(selectedNodeId)}
        focusNeighborsOnly={effectiveFocusOnly}
        onToggleFocusNeighbors={() => setFocusNeighborsOnly((prev) => !prev)}
        visibleNodesCount={visibleNodes.length}
        visibleEdgesCount={visibleEdgesCount}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onFocusRoot={handleFocusRoot}
        onFit={handleFit}
      />

      {initError && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#030712]/90 text-xs text-rose-300 p-6">
          Error al cargar el diagrama de nodos: {initError}
        </div>
      )}
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}
