export type GraphLayoutName = 'dagre-lr' | 'dagre-tb' | 'breadthfirst';
export type GraphViewMode = 'flow' | 'grouped';

const LAYOUT_BUILDERS: Record<
  GraphLayoutName,
  (isLargeGraph: boolean) => Record<string, unknown>
> = {
  'dagre-lr': (isLarge) => ({
    name: 'dagre',
    rankDir: 'LR',
    ranker: isLarge ? 'longest-path' : 'network-simplex',
    align: 'UL',
    nodeSep: isLarge ? 32 : 42,
    edgeSep: isLarge ? 16 : 24,
    rankSep: isLarge ? 130 : 155,
    padding: 60,
    spacingFactor: 1.05,
    animate: !isLarge,
    animationDuration: isLarge ? 0 : 360,
    animationEasing: 'ease-out-cubic',
  }),
  'dagre-tb': (isLarge) => ({
    name: 'dagre',
    rankDir: 'TB',
    ranker: isLarge ? 'longest-path' : 'network-simplex',
    nodeSep: isLarge ? 38 : 52,
    edgeSep: isLarge ? 16 : 24,
    rankSep: isLarge ? 105 : 120,
    padding: 60,
    spacingFactor: 1.05,
    animate: !isLarge,
    animationDuration: isLarge ? 0 : 360,
    animationEasing: 'ease-out-cubic',
  }),
  breadthfirst: (isLarge) => ({
    name: 'breadthfirst',
    directed: true,
    padding: 60,
    spacingFactor: isLarge ? 1.25 : 1.45,
    avoidOverlap: true,
    animate: !isLarge,
    animationDuration: isLarge ? 0 : 360,
    animationEasing: 'ease-out-cubic',
  }),
};

export function resolveLayoutConfig(
  viewMode: GraphViewMode,
  layout: GraphLayoutName,
  isLargeGraph = false,
): Record<string, unknown> {
  if (viewMode === 'grouped') {
    return {
      name: 'preset',
      padding: 60,
      animate: !isLargeGraph,
      animationDuration: isLargeGraph ? 0 : 360,
    };
  }
  return LAYOUT_BUILDERS[layout](isLargeGraph);
}
