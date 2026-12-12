export type GraphLayoutName = 'dagre-lr' | 'dagre-tb' | 'breadthfirst';
export type GraphViewMode = 'flow' | 'grouped';

const LAYOUT_BUILDERS: Record<GraphLayoutName, () => Record<string, unknown>> = {
  'dagre-lr': () => ({
    name: 'dagre',
    rankDir: 'LR',
    ranker: 'network-simplex',
    align: 'UL',
    nodeSep: 42,
    edgeSep: 24,
    rankSep: 155,
    padding: 60,
    spacingFactor: 1.05,
    animate: true,
    animationDuration: 360,
    animationEasing: 'ease-out-cubic',
  }),
  'dagre-tb': () => ({
    name: 'dagre',
    rankDir: 'TB',
    ranker: 'network-simplex',
    nodeSep: 52,
    edgeSep: 24,
    rankSep: 120,
    padding: 60,
    spacingFactor: 1.05,
    animate: true,
    animationDuration: 360,
    animationEasing: 'ease-out-cubic',
  }),
  breadthfirst: () => ({
    name: 'breadthfirst',
    directed: true,
    padding: 60,
    spacingFactor: 1.45,
    avoidOverlap: true,
    animate: true,
    animationDuration: 360,
    animationEasing: 'ease-out-cubic',
  }),
};

export function resolveLayoutConfig(
  viewMode: GraphViewMode,
  layout: GraphLayoutName,
): Record<string, unknown> {
  if (viewMode === 'grouped') {
    return { name: 'preset', padding: 60, animate: true, animationDuration: 360 };
  }
  return LAYOUT_BUILDERS[layout]();
}
