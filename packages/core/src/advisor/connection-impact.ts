import type { GraphEdge, GraphNode } from '@analysoft/types';
import type { ConnectionImpact } from './advisor-types';
import { describeIncomingImpact, describeOutgoingImpact } from './connection-descriptions';

const RISK_ORDER: Record<'high' | 'medium' | 'low', number> = { high: 0, medium: 1, low: 2 };

export function analyzeNodeConnections(
  node: GraphNode,
  nodeMap: Map<string, GraphNode>,
  edges: GraphEdge[],
): { impactsOnOthers: ConnectionImpact[]; dependsOnRisks: ConnectionImpact[] } {
  const impactsOnOthers: ConnectionImpact[] = [];
  const dependsOnRisks: ConnectionImpact[] = [];

  for (const edge of edges) {
    if (edge.source === edge.target) continue;
    const circular = Boolean(edge.isCircular);
    if (edge.target === node.id) {
      const consumer = nodeMap.get(edge.source);
      if (!consumer) continue;
      const desc = describeIncomingImpact(node, consumer, circular);
      impactsOnOthers.push({
        nodeId: consumer.id,
        direction: 'impacts',
        isCircular: circular,
        neighborHealth: consumer.healthScore,
        ...desc,
      });
    } else if (edge.source === node.id) {
      const target = nodeMap.get(edge.target);
      if (!target) continue;
      const desc = describeOutgoingImpact(node, target, circular);
      dependsOnRisks.push({
        nodeId: target.id,
        direction: 'dependsOn',
        isCircular: circular,
        neighborHealth: target.healthScore,
        ...desc,
      });
    }
  }

  impactsOnOthers.sort((a, b) => RISK_ORDER[a.riskLevel] - RISK_ORDER[b.riskLevel]);
  dependsOnRisks.sort((a, b) => RISK_ORDER[a.riskLevel] - RISK_ORDER[b.riskLevel]);

  return { impactsOnOthers, dependsOnRisks };
}
