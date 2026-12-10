'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import type { ProjectGraph, GraphNode } from '@analysoft/types';
import { getCytoscapeStylesheet } from './graph-stylesheet';
import { buildCytoscapeElements } from './graph-elements-builder';
import { registerTooltipEvents } from './graph-tooltip-handler';
import { centerCyOnNode, highlightCyNeighbors, runIfCyAlive } from './graph-viewer-helpers';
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

export function GraphViewer({ graph, onNodeSelect, selectedNodeId }: GraphViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cyRef = useRef<any>(null);
  const selectedNodeRef = useRef<string | null>(selectedNodeId);
  const [layout, setLayout] = useState<GraphLayoutName>('dagre');
  const [viewMode, setViewMode] = useState<GraphViewMode>('grouped');
  const [initError, setInitError] = useState<string | null>(null);
  const { filterTier, filterRole, setFilterTier, applyFilter } = useNodeFilter();

  useEffect(() => {
    selectedNodeRef.current = selectedNodeId;
  }, [selectedNodeId]);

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

        const visibleNodes = applyFilter(graph.nodes);
        const elements = buildCytoscapeElements(graph, visibleNodes, viewMode);

        cy = cytoscape({
          container: containerRef.current,
          elements,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          layout: resolveLayoutConfig(viewMode, layout) as any,
          style: getCytoscapeStylesheet(),
          pixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
          minZoom: 0.1,
          maxZoom: 5,
          wheelSensitivity: 0.2,
        });

        cyRef.current = cy;
        if (tooltipEl) registerTooltipEvents(cy, tooltipEl, containerRef.current);

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        cy.on('tap', 'node[!isParent]', (evt: any) => {
          const nodeId = evt.target.data('fullPath');
          onNodeSelect(graph.nodes.find((n) => n.id === nodeId) ?? null);
          highlightCyNeighbors(cy, nodeId);
        });

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        cy.on('tap', (evt: any) => {
          if (evt.target === cy) {
            onNodeSelect(null);
            highlightCyNeighbors(cy, null);
          }
        });

        cy.one('layoutstop', () => {
          if (cancelled || cy.destroyed()) return;
          const activeId = selectedNodeRef.current;
          if (activeId) {
            highlightCyNeighbors(cy, activeId);
            centerCyOnNode(cy, activeId);
          } else {
            cy.fit(undefined, 60);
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
  }, [graph, layout, viewMode, filterTier, filterRole]);

  useEffect(() => {
    highlightCyNeighbors(cyRef.current, selectedNodeId);
    centerCyOnNode(cyRef.current, selectedNodeId);
  }, [selectedNodeId]);

  const handleFit = useCallback(() => runIfCyAlive(cyRef.current, (c) => c.fit(undefined, 50)), []);
  const handleZoomIn = useCallback(() => runIfCyAlive(cyRef.current, (c) => c.zoom(c.zoom() * 1.3)), []);
  const handleZoomOut = useCallback(() => runIfCyAlive(cyRef.current, (c) => c.zoom(c.zoom() * 0.77)), []);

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
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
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
