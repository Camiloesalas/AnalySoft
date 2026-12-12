import type { GraphNode, ScoringWeights } from '@analysoft/types';
import {
  getProductionDependents,
  isDeclarativeContractNode,
  isGodObjectNode,
} from '../health-scorer';
import { DEFAULT_WEIGHTS } from '../weights';
import type { HealthVerdict, PenaltyBreakdown } from './advisor-types';
import { buildComplexityPenalty, buildCyclePenalty, buildFanInPenalty } from './penalty-rules';

export function resolveVerdict(score: number): {
  verdict: HealthVerdict;
  verdictLabel: 'Sano' | 'Riesgoso' | 'Crítico';
} {
  if (score >= 80) return { verdict: 'healthy', verdictLabel: 'Sano' };
  if (score >= 50) return { verdict: 'risky', verdictLabel: 'Riesgoso' };
  return { verdict: 'critical', verdictLabel: 'Crítico' };
}

function buildStructuralPenalties(node: GraphNode, weights: ScoringWeights): PenaltyBreakdown[] {
  const items: PenaltyBreakdown[] = [];
  const prodDeps = getProductionDependents(node);

  if (isGodObjectNode(node)) {
    items.push({
      factor: 'godObject',
      label: `God Object (${node.loc} LOC + ${prodDeps} dep. prod.)`,
      pointsLost: weights.godObjectPenalty,
      explanation: `Concentra demasiadas líneas de producción (${node.loc}) y además demasiados dependientes de producción (${prodDeps}).`,
      suggestion: `Separa responsabilidades en submódulos por dominio (< 250 LOC) para eliminar la penalización de -${weights.godObjectPenalty} pts.`,
    });
  }
  if (!isDeclarativeContractNode(node) && node.layer === 'domain' && prodDeps > 15) {
    items.push({
      factor: 'domainInstability',
      label: `Inestabilidad en Dominio (${prodDeps} dep. prod.)`,
      pointsLost: weights.domainInstabilityPenalty,
      explanation: `Es un archivo de capa domain con ${prodDeps} consumidores directos de producción; cualquier cambio rompe la arquitectura.`,
      suggestion: `Divide las reglas de negocio en agregados o servicios de dominio enfocados para recuperar +${weights.domainInstabilityPenalty} pts.`,
    });
  }
  return items;
}

/**
 * Computes the exact transparent penalty breakdown behind a node's health score.
 */
export function computePenaltyBreakdown(
  node: GraphNode,
  weights: ScoringWeights = DEFAULT_WEIGHTS,
): PenaltyBreakdown[] {
  const candidates = [
    buildComplexityPenalty(node, weights),
    buildCyclePenalty(node, weights),
    buildFanInPenalty(node, weights),
    ...buildStructuralPenalties(node, weights),
  ].filter((item): item is PenaltyBreakdown => item !== null);

  return candidates.sort((a, b) => b.pointsLost - a.pointsLost);
}
