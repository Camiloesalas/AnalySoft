import { describe, expect, it } from 'vitest';
import {
  buildWeightedSynapses,
  computeSynapseWeight,
} from '../../src/neural/synaptic-weights';
import { makeEdge, makeNode } from './fixtures';

describe('synaptic-weights', () => {
  it('computes base weights by edge type even when importedSymbols is empty', () => {
    const src = makeNode('a.ts');
    const tgt = makeNode('b.ts');

    const importWeight = computeSynapseWeight(makeEdge('a.ts', 'b.ts', { type: 'import' }), src, tgt);
    const requireWeight = computeSynapseWeight(makeEdge('a.ts', 'b.ts', { type: 'require' }), src, tgt);
    const dynamicWeight = computeSynapseWeight(
      makeEdge('a.ts', 'b.ts', { type: 'dynamic-import' }),
      src,
      tgt,
    );

    expect(importWeight.importedSymbolsCount).toBe(0);
    expect(importWeight.weight).toBeGreaterThan(requireWeight.weight);
    expect(requireWeight.weight).toBeGreaterThan(dynamicWeight.weight);
  });

  it('increases weight when importedSymbols are populated (capped at +1.5)', () => {
    const src = makeNode('a.ts');
    const tgt = makeNode('b.ts');

    const empty = computeSynapseWeight(makeEdge('a.ts', 'b.ts', { importedSymbols: [] }), src, tgt);
    const twoSymbols = computeSynapseWeight(
      makeEdge('a.ts', 'b.ts', { importedSymbols: ['foo', 'bar'] }),
      src,
      tgt,
    );
    const manySymbols = computeSynapseWeight(
      makeEdge('a.ts', 'b.ts', {
        importedSymbols: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'],
      }),
      src,
      tgt,
    );

    expect(twoSymbols.weight).toBeCloseTo(empty.weight + 0.5, 5);
    expect(manySymbols.weight).toBeCloseTo(empty.weight + 1.5, 5);
  });

  it('amplifies weight for circular edges and inverted layer dependencies', () => {
    const domain = makeNode('domain.ts', { layer: 'domain' });
    const presentation = makeNode('ui.tsx', { layer: 'presentation' });
    const app = makeNode('app.ts', { layer: 'application' });

    const downward = computeSynapseWeight(makeEdge('ui.tsx', 'app.ts'), presentation, app);
    const inverted = computeSynapseWeight(makeEdge('domain.ts', 'ui.tsx'), domain, presentation);
    const circular = computeSynapseWeight(
      makeEdge('ui.tsx', 'app.ts', { isCircular: true }),
      presentation,
      app,
    );

    expect(downward.isCrossLayer).toBe(true);
    expect(downward.layerDelta).toBe(1);
    expect(inverted.layerDelta).toBe(-2);
    expect(inverted.weight).toBeGreaterThan(downward.weight);
    expect(circular.weight).toBeCloseTo(downward.weight * 1.5, 5);
  });

  it('handles null or unrecognized custom layers without NaN', () => {
    const a = makeNode('a.ts', { layer: null });
    const b = makeNode('b.ts', { layer: 'domain' });
    const c = makeNode('c.ts', { layer: 'shared' as unknown as null });

    const res = computeSynapseWeight(makeEdge('a.ts', 'b.ts'), a, b);
    expect(res.isCrossLayer).toBe(false);
    expect(res.layerDelta).toBe(0);

    const custom = computeSynapseWeight(makeEdge('c.ts', 'b.ts'), c, b);
    expect(Number.isFinite(custom.weight)).toBe(true);
    expect(custom.isCrossLayer).toBe(false);
    expect(custom.layerDelta).toBe(0);
  });

  it('excludes dangling edges and normalizes weights into [0.15, 1.0]', () => {
    const nodes = [
      makeNode('a.ts', { healthScore: 95, metrics: { fanIn: 1, cyclomaticComplexity: 2 } }),
      makeNode('b.ts', { healthScore: 90, metrics: { fanIn: 2, cyclomaticComplexity: 3 } }),
      makeNode('c.ts', { healthScore: 30, metrics: { fanIn: 18, cyclomaticComplexity: 25 } }),
    ];
    const edges = [
      makeEdge('a.ts', 'b.ts', { type: 'dynamic-import' }),
      makeEdge('a.ts', 'c.ts', { isCircular: true, importedSymbols: ['x', 'y', 'z'] }),
      makeEdge('a.ts', 'missing.ts'),
    ];

    const synapses = buildWeightedSynapses(nodes, edges);
    expect(synapses).toHaveLength(2);
    expect(synapses[0].normalizedWeight).toBeCloseTo(0.15, 5);
    expect(synapses[1].normalizedWeight).toBeCloseTo(1.0, 5);
  });

  it('defaults normalizedWeight to 0.6 when all edges have identical weight', () => {
    const nodes = [makeNode('a.ts'), makeNode('b.ts')];
    const edges = [makeEdge('a.ts', 'b.ts')];

    const synapses = buildWeightedSynapses(nodes, edges);
    expect(synapses).toHaveLength(1);
    expect(synapses[0].normalizedWeight).toBe(0.6);
  });
});

