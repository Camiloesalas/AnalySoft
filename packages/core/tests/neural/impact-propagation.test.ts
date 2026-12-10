import { describe, expect, it } from 'vitest';
import { propagateImpact } from '../../src/neural/impact-propagation';
import { buildNeuronNodes } from '../../src/neural/neuron-centrality';
import { buildWeightedSynapses } from '../../src/neural/synaptic-weights';
import { makeEdge, makeNode } from './fixtures';

describe('impact-propagation', () => {
  const nodes = [
    makeNode('ui.tsx', { layer: 'presentation' }),
    makeNode('ctrl.ts', { layer: 'presentation' }),
    makeNode('svc.ts', { layer: 'application' }),
    makeNode('repo.ts', { layer: 'infrastructure' }),
    makeNode('db.ts', { layer: 'infrastructure' }),
    makeNode('isolated.ts', { layer: 'domain' }),
  ];
  const edges = [
    makeEdge('ui.tsx', 'ctrl.ts'),
    makeEdge('ctrl.ts', 'svc.ts'),
    makeEdge('svc.ts', 'repo.ts'),
    makeEdge('repo.ts', 'db.ts'),
  ];
  const synapses = buildWeightedSynapses(nodes, edges);
  const neurons = buildNeuronNodes(nodes, synapses);

  it('returns empty result for unknown originId', () => {
    const res = propagateImpact('missing.ts', neurons, synapses);
    expect(res.nodesById.size).toBe(0);
    expect(res.activeEdges).toEqual([]);
    expect(res.maxHop).toBe(0);
  });

  it('propagates downstream with attenuating signal strength', () => {
    const res = propagateImpact('ctrl.ts', neurons, synapses, { direction: 'downstream' });

    expect(res.nodesById.get('ctrl.ts')).toMatchObject({
      hop: 0,
      signalStrength: 1.0,
      direction: 'origin',
    });
    expect(res.nodesById.get('svc.ts')?.hop).toBe(1);
    expect(res.nodesById.get('repo.ts')?.hop).toBe(2);
    expect(res.nodesById.get('db.ts')?.hop).toBe(3);
    expect(res.nodesById.has('ui.tsx')).toBe(false);
    expect(res.nodesById.has('isolated.ts')).toBe(false);
    expect(res.downstreamCount).toBe(3);
    expect(res.upstreamCount).toBe(0);
    expect(res.nodesById.get('svc.ts')!.signalStrength).toBeGreaterThan(
      res.nodesById.get('repo.ts')!.signalStrength,
    );
  });

  it('propagates upstream to callers', () => {
    const res = propagateImpact('svc.ts', neurons, synapses, { direction: 'upstream' });

    expect(res.nodesById.get('ctrl.ts')?.direction).toBe('upstream');
    expect(res.nodesById.get('ui.tsx')?.hop).toBe(2);
    expect(res.nodesById.has('repo.ts')).toBe(false);
    expect(res.upstreamCount).toBe(2);
    expect(res.downstreamCount).toBe(0);
  });

  it('propagates in both directions simultaneously', () => {
    const res = propagateImpact('svc.ts', neurons, synapses, { direction: 'both' });

    expect(res.upstreamCount).toBe(2);
    expect(res.downstreamCount).toBe(2);
    expect(res.activeEdges).toHaveLength(4);
    expect(res.maxHop).toBe(2);
  });

  it('terminates safely on cycles and self-loops and respects maxHops', () => {
    const cyclicNodes = [makeNode('a.ts'), makeNode('b.ts'), makeNode('c.ts')];
    const cyclicEdges = [
      makeEdge('a.ts', 'a.ts', { isCircular: true }),
      makeEdge('a.ts', 'b.ts', { isCircular: true }),
      makeEdge('b.ts', 'c.ts', { isCircular: true }),
      makeEdge('c.ts', 'a.ts', { isCircular: true }),
    ];
    const cycSynapses = buildWeightedSynapses(cyclicNodes, cyclicEdges);
    const cycNeurons = buildNeuronNodes(cyclicNodes, cycSynapses);

    const res = propagateImpact('a.ts', cycNeurons, cycSynapses, {
      direction: 'both',
      maxHops: 2,
    });

    expect(res.maxHop).toBeLessThanOrEqual(2);
    expect(res.nodesById.get('a.ts')?.direction).toBe('origin');
  });
});

