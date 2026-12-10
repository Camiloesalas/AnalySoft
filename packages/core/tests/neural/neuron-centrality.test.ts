import { describe, expect, it } from 'vitest';
import {
  buildNeuronNodes,
  computeNeuronActivations,
} from '../../src/neural/neuron-centrality';
import { buildWeightedSynapses } from '../../src/neural/synaptic-weights';
import { makeEdge, makeNode } from './fixtures';

describe('neuron-centrality', () => {
  it('returns empty results for empty graph', () => {
    const map = computeNeuronActivations([], []);
    expect(map.size).toBe(0);
    expect(buildNeuronNodes([], [])).toEqual([]);
  });

  it('assigns activation 1.0 to a single isolated node', () => {
    const nodes = [makeNode('solo.ts', { loc: 100, healthScore: 90 })];
    const neurons = buildNeuronNodes(nodes, []);
    expect(neurons).toHaveLength(1);
    expect(neurons[0].activation).toBe(1.0);
    expect(neurons[0].tier).toBe('green');
    expect(neurons[0].radius).toBeGreaterThanOrEqual(10);
    expect(neurons[0].radius).toBeLessThanOrEqual(28);
  });

  it('ranks a central hub higher than leaf nodes and conserves rank with sinks', () => {
    const nodes = [
      makeNode('c1.ts', { layer: 'presentation' }),
      makeNode('c2.ts', { layer: 'presentation' }),
      makeNode('c3.ts', { layer: 'presentation' }),
      makeNode('hub.ts', { layer: 'domain', metrics: { fanIn: 3, fanOut: 1 } }),
      makeNode('sink.ts', { layer: 'infrastructure', metrics: { fanIn: 1, fanOut: 0 } }),
    ];
    const edges = [
      makeEdge('c1.ts', 'hub.ts'),
      makeEdge('c2.ts', 'hub.ts'),
      makeEdge('c3.ts', 'hub.ts'),
      makeEdge('hub.ts', 'sink.ts'),
    ];
    const synapses = buildWeightedSynapses(nodes, edges);
    const neurons = buildNeuronNodes(nodes, synapses);
    const byId = new Map(neurons.map((n) => [n.node.id, n]));

    expect(byId.get('hub.ts')!.activation).toBeGreaterThan(byId.get('c1.ts')!.activation);
    expect(byId.get('sink.ts')!.activation).toBeGreaterThan(0);
    expect(byId.get('hub.ts')!.synapticInWeight).toBeGreaterThan(0);
    expect(byId.get('hub.ts')!.synapticOutWeight).toBeGreaterThan(0);
  });

  it('converges on cyclic graphs and maps health tiers accurately', () => {
    const nodes = [
      makeNode('a.ts', { healthScore: 85, layer: null }),
      makeNode('b.ts', { healthScore: 60, layer: 'application' }),
      makeNode('c.ts', { healthScore: 30, layer: 'domain' }),
    ];
    const edges = [
      makeEdge('a.ts', 'b.ts', { isCircular: true }),
      makeEdge('b.ts', 'c.ts', { isCircular: true }),
      makeEdge('c.ts', 'a.ts', { isCircular: true }),
    ];
    const synapses = buildWeightedSynapses(nodes, edges);
    const neurons = buildNeuronNodes(nodes, synapses);
    const byId = new Map(neurons.map((n) => [n.node.id, n]));

    expect(byId.get('a.ts')!.tier).toBe('green');
    expect(byId.get('a.ts')!.layerKey).toBe('unclassified');
    expect(byId.get('b.ts')!.tier).toBe('yellow');
    expect(byId.get('c.ts')!.tier).toBe('red');
    for (const n of neurons) {
      expect(n.activation).toBeGreaterThanOrEqual(0.08);
      expect(n.activation).toBeLessThanOrEqual(1.0);
    }
  });
});

