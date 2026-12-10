import type { GraphNode, ScoringWeights } from '@analysoft/types';
import type { PenaltyBreakdown } from './advisor-types';

const UI_ROLES = new Set(['component', 'page', 'layout', 'boundary']);
const PARSER_ROLES = new Set(['parser', 'detector']);

function isDiscountedRole(node: GraphNode): boolean {
  const role = node.frameworkRole ?? '';
  if (node.language === 'tsx' || node.language === 'jsx' || UI_ROLES.has(role)) return true;
  return node.id.includes('parser') || node.id.includes('detector') || PARSER_ROLES.has(role);
}

export function buildComplexityPenalty(
  node: GraphNode,
  weights: ScoringWeights,
): PenaltyBreakdown | null {
  const discounted = isDiscountedRole(node);
  const cc = node.metrics.cyclomaticComplexity;
  const effectiveCC = discounted ? cc * 0.6 : cc;
  const points = Math.round(
    Math.min(weights.complexityCap, effectiveCC * weights.complexityMultiplier) * 10,
  ) / 10;
  if (points < 6) return null;

  const targetCC = discounted ? 22 : 13;
  return {
    factor: 'complexity',
    label: `Complejidad Ciclomática (CC=${cc})`,
    pointsLost: points,
    explanation: `Tiene ${cc} caminos de decisión lógica, lo que dificulta leerlo y probarlo sin introducir bugs.`,
    suggestion:
      cc > targetCC
        ? `Divide funciones largas o extrae helpers puros hasta bajar CC de ${cc} a <= ${targetCC}.`
        : `Simplifica condicionales anidados con retornos tempranos para ganar margen de salud.`,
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
  const fanIn = node.metrics.fanIn;
  if (fanIn <= 10) return null;
  const points = Math.min(weights.fanInCap, (fanIn - 10) * weights.fanInMultiplier);
  return {
    factor: 'fanIn',
    label: `Alto acoplamiento entrante (Fan-in=${fanIn})`,
    pointsLost: points,
    explanation: `${fanIn} módulos dependen directamente de este archivo; cambiar una firma impacta medio proyecto.`,
    suggestion: `Segrega sus exports en módulos más pequeños o define interfaces estables para reducir el fan-in por debajo de 10.`,
  };
}

