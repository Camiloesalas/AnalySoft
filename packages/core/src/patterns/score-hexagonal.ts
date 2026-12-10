import type { GraphNode, GraphEdge } from '@analysoft/types';

export function scoreHexagonal(nodes: GraphNode[], _edges: GraphEdge[]): number {
  const hasDomain = nodes.some((n) => n.layer === 'domain');
  const hasInfra = nodes.some((n) => n.layer === 'infrastructure');
  const layerPresence = (hasDomain ? 15 : 0) + (hasInfra ? 15 : 0);

  const domainNodes = nodes.filter((n) => n.layer === 'domain');
  const cleanDomainNodes = domainNodes.filter(
    (n) => n.frameworkRole !== 'repository',
  );
  const domainPurity =
    domainNodes.length > 0
      ? (cleanDomainNodes.length / domainNodes.length) * 50
      : 0;

  return Math.round(layerPresence + domainPurity);
}
