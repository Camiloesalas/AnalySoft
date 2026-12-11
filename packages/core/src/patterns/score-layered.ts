import type { GraphNode, GraphEdge } from '@analysoft/types';

const ENTRY_ROLES = new Set(['controller', 'api-route', 'cli', 'tui', 'page']);
const APP_ROLES = new Set(['service', 'bootstrap', 'parser', 'detector', 'script', 'plugin', 'hook']);
const DATA_OR_INFRA_ROLES = new Set(['repository', 'entity', 'adapter', 'config']);

export function scoreLayered(nodes: GraphNode[], edges: GraphEdge[]): number {
  const hasEntry = nodes.some((n) => n.frameworkRole !== null && ENTRY_ROLES.has(n.frameworkRole));
  const hasApp = nodes.some((n) => n.frameworkRole !== null && APP_ROLES.has(n.frameworkRole));
  const hasDataOrInfra = nodes.some(
    (n) => n.frameworkRole !== null && DATA_OR_INFRA_ROLES.has(n.frameworkRole),
  );
  const rolePresence = (hasEntry ? 15 : 0) + (hasApp ? 15 : 0) + (hasDataOrInfra ? 15 : 0);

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
