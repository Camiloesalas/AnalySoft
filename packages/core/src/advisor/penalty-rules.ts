import type { GraphNode, ScoringWeights } from '@analysoft/types';
import {
  computeComplexityPenalty,
  DISCOUNTED_FALLBACK_DENSITY,
  DISCOUNTED_HEALTHY_MAX_FUNCTION_CC,
  getComplexityDensity,
  getProductionDependents,
  HEALTHY_FALLBACK_DENSITY,
  HEALTHY_MAX_FUNCTION_CC,
  isDeclarativeContractNode,
  isDiscountedComplexityNode,
} from '../health-scorer';
import type { PenaltyBreakdown } from './advisor-types';

export function buildComplexityPenalty(
  node: GraphNode,
  weights: ScoringWeights,
): PenaltyBreakdown | null {
  const points = computeComplexityPenalty(node, weights);
  if (points <= 0) return null;

  const discounted = isDiscountedComplexityNode(node);

  if (node.metrics.ccMeasurementMode === 'fallback-density') {
    const density = getComplexityDensity(node);
    const targetDensity = discounted ? DISCOUNTED_FALLBACK_DENSITY : HEALTHY_FALLBACK_DENSITY;
    const totalCC = node.metrics.totalFileCC ?? node.metrics.cyclomaticComplexity;
    return {
      factor: 'complexity',
      label: `Densidad de complejidad (${(density * 100).toFixed(0)} decisiones / 100 LOC)`,
      pointsLost: points,
      explanation: `Este lenguaje se evaluó por densidad proporcional (CC total ${totalCC} en ${node.loc} LOC, superando el umbral sano de ${(targetDensity * 100).toFixed(0)} decisiones / 100 LOC).`,
      suggestion: `Simplifica ramas condicionales anidadas con retornos tempranos o mapas de despacho para bajar la densidad por debajo de ${(targetDensity * 100).toFixed(0)} decisiones / 100 LOC.`,
    };
  }

  const maxCC = node.metrics.maxFunctionCC ?? node.metrics.cyclomaticComplexity;
  const targetCC = discounted ? DISCOUNTED_HEALTHY_MAX_FUNCTION_CC : HEALTHY_MAX_FUNCTION_CC;
  const highCount = node.metrics.highComplexityFunctionsCount ?? (maxCC > targetCC ? 1 : 0);
  const severityNote = maxCC > 25 ? 'nivel crítico (> 25)' : 'nivel de riesgo (16–25)';

  return {
    factor: 'complexity',
    label: `Max CC por función (${maxCC}${highCount > 1 ? ` · ${highCount} funciones > ${HEALTHY_MAX_FUNCTION_CC}` : ''})`,
    pointsLost: points,
    explanation: `Al menos una función alcanza CC=${maxCC} (${severityNote}), lo que dificulta leerla y probarla de forma aislada.`,
    suggestion: `Divide las funciones que superan CC=${targetCC} usando retornos tempranos, tablas de despacho o helpers cohesivos hasta dejar cada función en <= ${targetCC}.`,
  };
}

export function buildCyclePenalty(
  node: GraphNode,
  weights: ScoringWeights,
): PenaltyBreakdown | null {
  const len = node.metrics.cycleLength;
  if (len <= 1) return null;
  const points = Math.min(weights.circularCap, weights.circularBase + (len - 2) * weights.circularStep);
  return {
    factor: 'cycle',
    label: `Dependencia Circular (${len} archivos)`,
    pointsLost: points,
    explanation: `Participa en un ciclo cerrado de ${len} archivos que se importan entre sí.`,
    suggestion: `Extrae tipos, constantes o lógica compartida a un módulo base independiente para romper el ciclo (+${points} pts).`,
  };
}

export function buildFanInPenalty(
  node: GraphNode,
  weights: ScoringWeights,
): PenaltyBreakdown | null {
  if (isDeclarativeContractNode(node)) return null;
  const prodDeps = getProductionDependents(node);
  if (prodDeps <= 10) return null;
  const points = Math.min(weights.fanInCap, (prodDeps - 10) * weights.fanInMultiplier);
  return {
    factor: 'fanIn',
    label: `Alto acoplamiento entrante (${prodDeps} dependientes prod.)`,
    pointsLost: points,
    explanation: `${prodDeps} archivos de producción dependen directamente de este módulo; cambiar una firma impacta medio proyecto.`,
    suggestion: `Segrega sus exports en módulos más pequeños o define interfaces estables para reducir los dependientes de producción por debajo de 10.`,
  };
}
