import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { GraphNode, ProjectGraph } from '@analysoft/types';
import type { NeuronNode } from '@analysoft/core';
import {
  buildTree,
  computeDefaultCollapsedDirs,
  layoutTree,
} from '../tree-map-builder';
import { NeuralJourneyBar } from '../neural/NeuralJourneyBar';
import { NodeDetailPanel } from '../NodeDetailPanel';
import { LeftSidebar } from '../PageStates';

function makeNode(id: string, healthScore = 90): GraphNode {
  return {
    id,
    language: 'ts',
    frameworkRole: 'service',
    loc: 80,
    exports: ['run'],
    healthScore,
    layer: 'application',
    packageScope: 'package.json',
    metrics: {
      fanIn: 1,
      fanOut: 1,
      productionDependents: 1,
      cyclomaticComplexity: 4,
      maxFunctionCC: 4,
      cycleLength: 1,
    },
  };
}

describe('Workspace collapsible panels, NeuralJourneyBar minimize, and Root-first Tree Map', () => {
  it('auto-collapses dense folders on large projects and lays out expanded leaf files in compact multi-row grids', () => {
    const nodes: GraphNode[] = [
      makeNode('src/main.ts'),
      ...Array.from({ length: 32 }, (_, i) => makeNode(`src/services/svc-${i}.service.ts`)),
    ];

    const defaultCollapsed = computeDefaultCollapsedDirs(nodes);
    expect(defaultCollapsed.has('dir:src/services')).toBe(true);
    expect(defaultCollapsed.has('dir:root')).toBe(false);

    const collapsedTree = buildTree(nodes, defaultCollapsed);
    expect(collapsedTree[0].isRoot).toBe(true);
    expect(collapsedTree[0].label).toBe('Carpeta Raíz');

    // When expanded, 32 leaf services wrap into a compact 4-column grid instead of a 4,700px single row
    const expandedTree = buildTree(nodes, new Set());
    const laidOut = layoutTree(expandedTree, 0, 0);
    expect(laidOut[0].width).toBeLessThan(1200);
  });

  it('minimizes and restores NeuralJourneyBar without losing the selected neuron', () => {
    const neuron = {
      node: makeNode('src/services/auth.service.ts', 88),
    } as unknown as NeuronNode;
    const onReset = vi.fn();

    render(
      <NeuralJourneyBar
        selectedNeuron={neuron}
        trailIds={['src/services/auth.service.ts']}
        historyIndex={0}
        canGoBack={false}
        canGoForward={false}
        upstreamNeighbors={[{ id: 'src/controllers/auth.controller.ts', label: 'auth.controller.ts', weight: 1, isCircular: false }]}
        downstreamNeighbors={[{ id: 'src/repositories/user.repository.ts', label: 'user.repository.ts', weight: 1, isCircular: false }]}
        onHopTo={vi.fn()}
        onJumpToHistoryIndex={vi.fn()}
        onBack={vi.fn()}
        onForward={vi.fn()}
        onCenterCurrent={vi.fn()}
        onResetJourney={onReset}
      />,
    );

    expect(screen.getByText(/Quienes la usan/i)).toBeTruthy();

    // Collapse bar
    fireEvent.click(screen.getByRole('button', { name: /Bajar cuadro de recorrido/i }));
    expect(screen.queryByText(/Quienes la usan/i)).toBeNull();
    expect(screen.getByRole('button', { name: /Mostrar recorrido neuronal/i })).toBeTruthy();
    expect(onReset).not.toHaveBeenCalled();

    // Restore bar
    fireEvent.click(screen.getByRole('button', { name: /Mostrar recorrido neuronal/i }));
    expect(screen.getByText(/Quienes la usan/i)).toBeTruthy();
  });

  it('allows hiding NodeDetailPanel without clearing selection and collapsing LeftSidebar', () => {
    const node = makeNode('src/services/album.service.ts', 85);
    const graph: ProjectGraph = {
      schemaVersion: '1.0.0',
      meta: {
        projectName: 'Demo',
        generatedAt: '2026-12-12T00:00:00.000Z',
        detectedFrameworks: ['nestjs'],
        detectedArchitecture: 'layered',
        architectureConfidence: 90,
        overallHealthScore: 85,
        parseErrors: [],
      },
      nodes: [node],
      edges: [],
    };

    const onHide = vi.fn();
    const onClose = vi.fn();
    const onCollapse = vi.fn();

    render(
      <>
        <LeftSidebar
          graph={graph}
          leftTab="metrics"
          onTabChange={vi.fn()}
          selectedNodeId={node.id}
          onSelectNode={vi.fn()}
          onCollapse={onCollapse}
        />
        <NodeDetailPanel node={node} graph={graph} onHide={onHide} onClose={onClose} />
      </>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Guardar panel sin deseleccionar/i }));
    expect(onHide).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Ocultar panel de salud y sugerencias/i }));
    expect(onCollapse).toHaveBeenCalledTimes(1);
  });
});
