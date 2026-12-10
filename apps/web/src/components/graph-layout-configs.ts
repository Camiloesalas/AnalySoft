export type GraphLayoutName = 'dagre' | 'cose' | 'breadthfirst';
export type GraphViewMode = 'grouped' | 'detailed';

const LAYOUT_BUILDERS: Record<GraphLayoutName, () => Record<string, unknown>> = {
  dagre: () => ({
    name: 'dagre',
    rankDir: 'TB',
    nodeSep: 140,
    rankSep: 180,
    padding: 80,
    spacingFactor: 1.3,
    animate: true,
    animationDuration: 500,
    animationEasing: 'ease-in-out-cubic',
  }),
  breadthfirst: () => ({
    name: 'breadthfirst',
    directed: true,
    padding: 80,
    spacingFactor: 2.2,
    avoidOverlap: true,
    animate: true,
    animationDuration: 500,
    animationEasing: 'ease-in-out-cubic',
  }),
  cose: () => ({
    name: 'cose',
    padding: 80,
    nodeOverlap: 20,
    nodeRepulsion: () => 800000,
    idealEdgeLength: () => 160,
    edgeElasticity: () => 100,
    nestingFactor: 5,
    gravity: 0.25,
    componentSpacing: 160,
    animate: true,
    animationDuration: 500,
    animationEasing: 'ease-in-out-cubic',
  }),
};

export function resolveLayoutConfig(
  viewMode: GraphViewMode,
  layout: GraphLayoutName,
): Record<string, unknown> {
  if (viewMode === 'grouped') {
    return { name: 'preset', padding: 80, animate: true, animationDuration: 500 };
  }
  return LAYOUT_BUILDERS[layout]();
}

