import type { ProjectGraph } from '@analysoft/types';
import { describe, expect, it } from 'vitest';
import {
  buildNeuralGraphModel,
  computeJourneyPositions,
  computeLayeredPositions,
  computeNeuralLayout,
  computeOrganicPositions,
  orderColumnsByBarycenter,
} from '../../src/neural/neural-layout';
import { buildNeuronNodes } from '../../src/neural/neuron-centrality';
import { buildWeightedSynapses } from '../../src/neural/synaptic-weights';
import { makeEdge, makeNode } from './fixtures';

describe('neural-layout', () => {
  it('handles empty graph gracefully', () => {
    const emptyGraph: ProjectGraph = {
      schemaVersion: '1.0.0',
      meta: {
        projectName: 'empty',
        generatedAt: new Date().toISOString(),
        detectedFrameworks: [],
        detectedArchitecture: 'unclassified',
        architectureConfidence: 0,
        overallHealthScore: 100,
        parseErrors: [],
      },
      nodes: [],
      edges: [],
    };
    const model = buildNeuralGraphModel(emptyGraph);
    expect(model.neurons).toEqual([]);
    expect(model.synapses).toEqual([]);
    expect(model.positions.size).toBe(0);
    expect(model.bounds).toEqual({ minX: 0, maxX: 0, minY: 0, maxY: 0 });
  });

  it('orders non-empty layers left-to-right in layered mode', () => {
    const nodes = [
      makeNode('db.ts', { layer: 'infrastructure' }),
      makeNode('entity.ts', { layer: 'domain' }),
      makeNode('svc.ts', { layer: 'application' }),
      makeNode('page.tsx', { layer: 'presentation' }),
      makeNode('misc.ts', { layer: null }),
    ];
    const neurons = buildNeuronNodes(nodes, []);
    const pos = computeLayeredPositions(neurons);

    expect(pos.get('page.tsx')!.x).toBeLessThan(pos.get('svc.ts')!.x);
    expect(pos.get('svc.ts')!.x).toBeLessThan(pos.get('entity.ts')!.x);
    expect(pos.get('entity.ts')!.x).toBeLessThan(pos.get('db.ts')!.x);
    expect(pos.get('db.ts')!.x).toBeLessThan(pos.get('misc.ts')!.x);
  });

  it('wraps large columns into sub-columns when exceeding maxPerSubColumn', () => {
    const nodes = Array.from({ length: 15 }, (_, i) =>
      makeNode(`util-${i}.ts`, { layer: null }),
    );
    const neurons = buildNeuronNodes(nodes, []);
    const pos = computeLayeredPositions(neurons, { maxPerSubColumn: 6 });
    const distinctXs = new Set(Array.from(pos.values()).map((p) => p.x));

    expect(distinctXs.size).toBe(3);
  });

  it('computes deterministic organic layout without NaN', () => {
    const nodes = [
      makeNode('a.ts', { layer: 'presentation' }),
      makeNode('b.ts', { layer: 'application' }),
      makeNode('c.ts', { layer: 'domain' }),
    ];
    const edges = [makeEdge('a.ts', 'b.ts'), makeEdge('b.ts', 'c.ts')];
    const synapses = buildWeightedSynapses(nodes, edges);
    const neurons = buildNeuronNodes(nodes, synapses);

    const pos1 = computeOrganicPositions(neurons, synapses);
    const pos2 = computeOrganicPositions(neurons, synapses);

    for (const [id, p1] of pos1.entries()) {
      const p2 = pos2.get(id)!;
      expect(Number.isFinite(p1.x)).toBe(true);
      expect(Number.isFinite(p1.y)).toBe(true);
      expect(p1.x).toBeCloseTo(p2.x, 6);
      expect(p1.y).toBeCloseTo(p2.y, 6);
    }

    const { bounds } = computeNeuralLayout(neurons, synapses, 'organic');
    expect(bounds.maxX).toBeGreaterThan(bounds.minX);
  });

  it('falls back to unclassified for unrecognized custom layer strings in both modes', () => {
    const nodes = [
      makeNode('custom.ts', { layer: 'shared' as unknown as null }),
      makeNode('app.ts', { layer: 'application' }),
    ];
    const edges = [makeEdge('custom.ts', 'app.ts')];
    const synapses = buildWeightedSynapses(nodes, edges);
    const neurons = buildNeuronNodes(nodes, synapses);

    expect(neurons[0].layerKey).toBe('unclassified');
    const organic = computeOrganicPositions(neurons, synapses);
    expect(Number.isFinite(organic.get('custom.ts')!.x)).toBe(true);
  });

  it('centers focused neuron with upstream on left, downstream on right, and unrelated below in journey mode', () => {
    const nodes = [
      makeNode('page.tsx', { layer: 'presentation' }),
      makeNode('service.ts', { layer: 'application' }),
      makeNode('repo.ts', { layer: 'infrastructure' }),
      makeNode('orphan.ts', { layer: null }),
    ];
    const edges = [makeEdge('page.tsx', 'service.ts'), makeEdge('service.ts', 'repo.ts')];
    const synapses = buildWeightedSynapses(nodes, edges);
    const neurons = buildNeuronNodes(nodes, synapses);

    const focused = computeJourneyPositions(neurons, synapses, { focusNodeId: 'service.ts' });
    expect(focused.get('service.ts')!.x).toBe(0);
    expect(focused.get('service.ts')!.y).toBe(0);
    expect(focused.get('page.tsx')!.x).toBeLessThan(0);
    expect(focused.get('repo.ts')!.x).toBeGreaterThan(0);
    expect(focused.get('orphan.ts')!.columnIndex).toBe(99);
    expect(focused.get('orphan.ts')!.y).toBeGreaterThan(100);

    // Without focus: topological flow orders entrypoints left -> dependencies right
    const flow = computeJourneyPositions(neurons, synapses);
    expect(flow.get('page.tsx')!.x).toBeLessThan(flow.get('service.ts')!.x);
    expect(flow.get('service.ts')!.x).toBeLessThan(flow.get('repo.ts')!.x);
  });

  it('reorders columns by barycenter to uncross connected neuron pairs', () => {
    const nodes = [
      makeNode('a.ts', { layer: 'presentation' }),
      makeNode('b.ts', { layer: 'presentation' }),
      makeNode('x.ts', { layer: 'application' }),
      makeNode('y.ts', { layer: 'application' }),
    ];
    // Crossed initial order: [a, b] -> [x, y] where a connects to y and b connects to x
    const edges = [makeEdge('a.ts', 'y.ts'), makeEdge('b.ts', 'x.ts')];
    const synapses = buildWeightedSynapses(nodes, edges);
    const neurons = buildNeuronNodes(nodes, synapses);
    const byId = new Map(neurons.map((n) => [n.node.id, n]));

    const ordered = orderColumnsByBarycenter(
      [
        [byId.get('a.ts')!, byId.get('b.ts')!],
        [byId.get('x.ts')!, byId.get('y.ts')!],
      ],
      synapses,
      2,
    );
    // Column 1 should flip to [y, x] so a->y and b->x no longer cross
    expect(ordered[1].map((n) => n.node.id)).toEqual(['y.ts', 'x.ts']);
  });
});

