import type { ArchitectureLayer, GraphEdge, GraphNode } from '@analysoft/types';

export function makeNode(
  id: string,
  overrides: Partial<Omit<GraphNode, 'metrics'>> & {
    metrics?: Partial<GraphNode['metrics']>;
  } = {},
): GraphNode {
  const { metrics, ...rest } = overrides;
  return {
    id,
    language: 'ts',
    frameworkRole: 'service',
    loc: 100,
    exports: [],
    healthScore: 85,
    layer: 'application' as ArchitectureLayer,
    packageScope: 'apps/api',
    ...rest,
    metrics: {
      fanIn: 1,
      fanOut: 1,
      cyclomaticComplexity: 4,
      cycleLength: 1,
      ...metrics,
    },
  };
}

export function makeEdge(
  source: string,
  target: string,
  overrides: Partial<GraphEdge> = {},
): GraphEdge {
  return {
    source,
    target,
    type: 'import',
    importedSymbols: [],
    isCircular: false,
    ...overrides,
  };
}

