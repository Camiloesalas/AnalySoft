import {
  calculateHealthScore,
  calculateOverallHealthScore,
  detectArchitecture,
  DEFAULT_WEIGHTS,
} from '@analysoft/core';
import type { GraphNode, GraphEdge } from '@analysoft/types';

function makeNode(overrides: Partial<GraphNode> = {}): GraphNode {
  return {
    id: 'src/app.ts',
    language: 'ts',
    loc: 50,
    healthScore: 100,
    frameworkRole: 'service',
    layer: 'application',
    packageScope: 'package.json',
    exports: [],
    metrics: {
      fanIn: 1,
      fanOut: 1,
      cyclomaticComplexity: 2,
      cycleLength: 1,
    },
    ...overrides,
  };
}

describe('@analysoft/core scoring and architecture detection', () => {
  it('computes high health for simple nodes and penalizes cyclic god objects', () => {
    const clean = makeNode();
    const cleanScore = calculateHealthScore(clean, DEFAULT_WEIGHTS);
    expect(cleanScore).toBeGreaterThanOrEqual(90);

    const godCycle = makeNode({
      loc: 600,
      layer: 'domain',
      metrics: { fanIn: 20, fanOut: 15, cyclomaticComplexity: 25, cycleLength: 4 },
    });
    const badScore = calculateHealthScore(godCycle, DEFAULT_WEIGHTS);
    expect(badScore).toBeLessThan(cleanScore);
    expect(badScore).toBeGreaterThanOrEqual(0);
  });

  it('computes LOC-weighted overall health score', () => {
    const nodes = [
      makeNode({ id: 'a.ts', loc: 100, healthScore: 100 }),
      makeNode({ id: 'b.ts', loc: 100, healthScore: 50 }),
    ];
    expect(calculateOverallHealthScore(nodes)).toBe(75);
  });

  it('detects spaghetti architecture when cycles dominate', () => {
    const nodes = [
      makeNode({ id: 'a.ts', frameworkRole: 'unclassified', layer: null, metrics: { fanIn: 5, fanOut: 5, cyclomaticComplexity: 10, cycleLength: 3 } }),
      makeNode({ id: 'b.ts', frameworkRole: 'unclassified', layer: null, metrics: { fanIn: 5, fanOut: 5, cyclomaticComplexity: 10, cycleLength: 3 } }),
      makeNode({ id: 'c.ts', frameworkRole: 'unclassified', layer: null, metrics: { fanIn: 5, fanOut: 5, cyclomaticComplexity: 10, cycleLength: 3 } }),
    ];
    const edges: GraphEdge[] = [
      { source: 'a.ts', target: 'b.ts', type: 'import', isCircular: true, importedSymbols: [] },
      { source: 'b.ts', target: 'c.ts', type: 'import', isCircular: true, importedSymbols: [] },
      { source: 'c.ts', target: 'a.ts', type: 'import', isCircular: true, importedSymbols: [] },
    ];

    const result = detectArchitecture(nodes, edges, ['package.json']);
    expect(result.pattern).toBe('spaghetti');
    expect(result.confidence).toBeGreaterThanOrEqual(50);
  });
});

