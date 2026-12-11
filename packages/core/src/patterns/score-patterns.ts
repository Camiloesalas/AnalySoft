import type { GraphNode, GraphEdge } from '@analysoft/types';
import { getProductionDependents } from '../health-scorer';

export function scoreMicroservices(
  nodes: GraphNode[],
  edges: GraphEdge[],
  packageScopes: string[],
): number {
  if (packageScopes.length < 2) return 0;

  const isMonorepo = packageScopes.some((p) => {
    const posix = p.replace(/\\/g, '/');
    return (
      posix.includes('/packages/') ||
      posix.includes('/apps/') ||
      posix.includes('/crates/')
    );
  });

  if (isMonorepo) {
    return 30;
  }

  const scopeScore = Math.min(40, packageScopes.length * 10);

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const crossScopeEdges = edges.filter((edge) => {
    const srcNode = nodeMap.get(edge.source);
    const tgtNode = nodeMap.get(edge.target);
    return (
      srcNode?.packageScope &&
      tgtNode?.packageScope &&
      srcNode.packageScope !== tgtNode.packageScope
    );
  }).length;

  const isolationScore = Math.max(0, 60 - crossScopeEdges * 5);

  return Math.round(scopeScore + isolationScore);
}

export function scoreSpaghetti(nodes: GraphNode[], edges: GraphEdge[]): number {
  const unclassifiedRatio =
    nodes.length > 0
      ? nodes.filter((n) => n.frameworkRole === null || n.frameworkRole === 'unclassified').length /
        nodes.length
      : 0;

  const circularRatio =
    edges.length > 0
      ? edges.filter((e) => e.isCircular).length / edges.length
      : 0;
  const cycleScore = Math.min(35, circularRatio * 100);

  const avgFanIn =
    nodes.length > 0
      ? nodes.reduce((sum, n) => sum + getProductionDependents(n), 0) / nodes.length
      : 0;
  const couplingScore = Math.min(30, avgFanIn * 3);

  // Lack of web framework roles alone is not spaghetti; require real structural degradation (cycles or high coupling)
  const hasStructuralSmell = circularRatio > 0 || avgFanIn > 6;
  const unclassifiedCap = hasStructuralSmell ? 35 : 20;
  const unclassifiedScore = Math.min(unclassifiedCap, unclassifiedRatio * 35);

  return Math.round(unclassifiedScore + cycleScore + couplingScore);
}
