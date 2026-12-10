import type { GraphNode, ProjectGraph, ScoringWeights } from '@analysoft/types';
import { DEFAULT_WEIGHTS } from '../weights';
import type { ConnectionImpact, NodeDiagnosis, PenaltyBreakdown } from './advisor-types';
import { computeBlastRadius } from './blast-radius';
import { analyzeNodeConnections } from './connection-impact';
import { computePenaltyBreakdown, resolveVerdict } from './penalty-breakdown';

function buildNodeSummary(
  node: GraphNode,
  verdictLabel: 'Sano' | 'Riesgoso' | 'Crítico',
  penalties: PenaltyBreakdown[],
  blastRadius: number,
): string {
  if (verdictLabel === 'Sano') {
    const hubNote =
      blastRadius >= 5
        ? ` Al tener un radio de impacto de ${blastRadius} archivos, conviene protegerlo con pruebas unitarias.`
        : ' Mantiene baja complejidad, cero ciclos y acoplamiento controlado.';
    return `Es Sano (${node.healthScore}/100).${hubNote}`;
  }

  const topCauses = penalties
    .slice(0, 2)
    .map((p) => `${p.label} (-${p.pointsLost} pts)`)
    .join(' y ');
  const causesText = topCauses || 'acumulación de complejidad y acoplamiento';

  if (verdictLabel === 'Crítico') {
    return `Es Crítico (${node.healthScore}/100) principalmente por ${causesText}. Requiere refactorización prioritaria antes de seguir añadiendo lógica.`;
  }
  return `Es Riesgoso (${node.healthScore}/100) debido a ${causesText}. Está cerca de degradarse si crece más.`;
}

function buildNodeRecommendations(
  node: GraphNode,
  penalties: PenaltyBreakdown[],
  dependsOnRisks: ConnectionImpact[],
  blastRadius: number,
): string[] {
  const recs = penalties.map((p) => p.suggestion);

  const highDep = dependsOnRisks.find((d) => d.riskLevel === 'high' && !d.isCircular);
  if (highDep) {
    recs.push(`Desacopla la dependencia riesgosa hacia "${highDep.nodeId}" usando una interfaz o adaptador.`);
  }

  if (node.loc > 400 && !penalties.some((p) => p.factor === 'godObject')) {
    recs.push(`Archivo extenso (${node.loc} LOC): divídelo en submódulos cohesivos (< 300 LOC).`);
  }

  if (recs.length === 0) {
    recs.push(
      blastRadius >= 4
        ? `Buen estado general. Como impacta a ${blastRadius} archivos, mantén estables sus exports y cobertura de tests.`
        : 'Buen estado general: conserva funciones pequeñas (< 50 líneas) y evita importar módulos de capas superiores.',
    );
  }

  return recs;
}

/**
 * Generates a full developer-focused diagnosis for a single file node, explaining
 * why it is healthy/risky/critical, how to improve it, and how it affects connected files.
 */
export function diagnoseNode(
  node: GraphNode,
  graph: ProjectGraph,
  weights: ScoringWeights = DEFAULT_WEIGHTS,
): NodeDiagnosis {
  const { verdict, verdictLabel } = resolveVerdict(node.healthScore);
  const penalties = computePenaltyBreakdown(node, weights);
  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
  const { impactsOnOthers, dependsOnRisks } = analyzeNodeConnections(node, nodeMap, graph.edges);
  const blastRadiusCount = computeBlastRadius(node.id, graph.edges);

  return {
    nodeId: node.id,
    healthScore: node.healthScore,
    verdict,
    verdictLabel,
    summary: buildNodeSummary(node, verdictLabel, penalties, blastRadiusCount),
    penalties,
    recommendations: buildNodeRecommendations(node, penalties, dependsOnRisks, blastRadiusCount),
    impactsOnOthers,
    dependsOnRisks,
    blastRadiusCount,
  };
}
