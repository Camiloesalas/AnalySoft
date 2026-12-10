import type { GraphNode, GraphEdge } from '@analysoft/types';

export function scoreLayered(nodes: GraphNode[], edges: GraphEdge[]): number {
  const hasController = nodes.some((n) => n.frameworkRole === 'controller' || n.frameworkRole === 'api-route');
  const hasService = nodes.some((n) => n.frameworkRole === 'service');
  const hasRepositoryOrEntity = nodes.some((n) => n.frameworkRole === 'repository' || n.frameworkRole === 'entity');
  const rolePresence = (hasController ? 15 : 0) + (hasService ? 15 : 0) + (hasRepositoryOrEntity ? 15 : 0);

  const layerOrder: Record<string, number> = {
    presentation: 0,
    application: 1,
    domain: 2,
    infrastructure: 3,
  };

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  let respectingEdges = 0;
  let totalLayeredEdges = 0;

  for (const edge of edges) {
    const src = nodeMap.get(edge.source);
    const tgt = nodeMap.get(edge.target);
    const srcOrder = src?.layer ? layerOrder[src.layer] : undefined;
    const tgtOrder = tgt?.layer ? layerOrder[tgt.layer] : undefined;
    if (srcOrder === undefined || tgtOrder === undefined) continue;
    totalLayeredEdges++;
    if (srcOrder <= tgtOrder) respectingEdges++;
  }

  const directionScore =
    totalLayeredEdges > 0
      ? (respectingEdges / totalLayeredEdges) * 35
      : 20;

  const circularEdges = edges.filter((e) => e.isCircular).length;
  const cycleScore = Math.max(0, 20 - circularEdges * 2);

  return Math.round(rolePresence + directionScore + cycleScore);
}
