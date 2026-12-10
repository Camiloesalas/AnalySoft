import type { GraphEdge, GraphNode, ProjectGraph } from '@analysoft/types';
import { extractGroupKey, listAvailableGroups } from './uml-naming';
import type { UmlOptions } from './uml-types';

function sortByConnectivity(nodes: GraphNode[]): GraphNode[] {
  return [...nodes].sort(
    (a, b) => b.metrics.fanIn + b.metrics.fanOut - (a.metrics.fanIn + a.metrics.fanOut),
  );
}

function selectFocusNodes(
  graph: ProjectGraph,
  focusNodeId: string | null | undefined,
  maxNodes: number,
): GraphNode[] {
  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
  const root = (focusNodeId ? nodeMap.get(focusNodeId) : undefined) ?? sortByConnectivity(graph.nodes)[0];
  if (!root) return [];

  const picked = new Set<string>([root.id]);
  for (const edge of graph.edges) {
    if (picked.size >= maxNodes) break;
    if (edge.source === root.id && nodeMap.has(edge.target)) picked.add(edge.target);
    if (edge.target === root.id && nodeMap.has(edge.source)) picked.add(edge.source);
  }
  return Array.from(picked).map((id) => nodeMap.get(id)!);
}

export function selectScopedSubgraph(
  graph: ProjectGraph,
  options: UmlOptions,
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const maxNodes = options.maxNodes ?? 24;
  let nodes: GraphNode[];

  if (options.scopeMode === 'focus') {
    nodes = selectFocusNodes(graph, options.focusNodeId, maxNodes);
  } else if (options.scopeMode === 'package') {
    const groups = listAvailableGroups(graph.nodes);
    const chosenGroup = options.packageFilter || groups[0] || '';
    nodes = graph.nodes.filter((n) => extractGroupKey(n) === chosenGroup).slice(0, maxNodes);
  } else {
    nodes = sortByConnectivity(graph.nodes).slice(0, maxNodes);
  }

  const allowed = new Set(nodes.map((n) => n.id));
  const edges = graph.edges.filter((e) => allowed.has(e.source) && allowed.has(e.target));
  return { nodes, edges };
}
