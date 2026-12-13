/**
 * health-scorer.ts
 * Pure functions for calculating individual and aggregate health scores.
 */

import type { GraphNode, ScoringWeights } from '@analysoft/types';
import { DEFAULT_WEIGHTS } from './weights';

export const HEALTHY_MAX_FUNCTION_CC = 15;
export const DISCOUNTED_HEALTHY_MAX_FUNCTION_CC = 20;
export const HEALTHY_FALLBACK_DENSITY = 0.16;
export const DISCOUNTED_FALLBACK_DENSITY = 0.22;

export function isDiscountedComplexityNode(node: GraphNode): boolean {
  const role = node.frameworkRole ?? '';
  const uiOrParser = ['component', 'page', 'layout', 'boundary', 'parser', 'detector', 'tui'].includes(role);
  const uiLang = ['tsx', 'jsx'].includes(node.language);
  const parserPath = /(?:parser|detector)/.test(node.id);
  return uiOrParser || uiLang || parserPath;
}

export const DECLARATIVE_CONTRACT_MAX_CC = 5;
export const DECLARATIVE_FALLBACK_DENSITY = 0.08;
const DECLARATIVE_MAX_TOTAL_CC = 12;
const DTO_MAX_TOTAL_CC = 45;

const DECLARATIVE_PATH_RE =
  /(?:^|\/)(?:types?|enums?|constants?|interfaces?|contracts?|decorators?|schemas?)\.[^/]+$|(?:\.(?:dto|enum|enums|types?|interface|interfaces|constants?|table|schema)\.[^/]+$)|(?:^|\/)schemas?\/(?:index|enums?|functions?)\.[^/]+$/i;

/**
 * Purely declarative / shared-contract files (enums, types, constants, DTOs, schema tables/indexes)
 * with low cyclomatic complexity are meant to be widely imported and are not logic God Objects.
 * Logic-heavy domain entities and config engines are NOT exempted.
 */
export function isDeclarativeContractNode(node: GraphNode): boolean {
  const isFallback = node.metrics.ccMeasurementMode === 'fallback-density';
  const maxCC = node.metrics.maxFunctionCC ?? node.metrics.cyclomaticComplexity;
  const totalCC = node.metrics.totalFileCC ?? node.metrics.cyclomaticComplexity;

  if (node.frameworkRole === 'dto') {
    if (isFallback) return getComplexityDensity(node) <= HEALTHY_FALLBACK_DENSITY;
    return maxCC <= HEALTHY_MAX_FUNCTION_CC && totalCC <= DTO_MAX_TOTAL_CC;
  }

  const normalized = node.id.replace(/\\/g, '/');
  if (!DECLARATIVE_PATH_RE.test(normalized)) return false;

  if (isFallback) return getComplexityDensity(node) <= DECLARATIVE_FALLBACK_DENSITY;
  return maxCC <= DECLARATIVE_CONTRACT_MAX_CC && totalCC <= DECLARATIVE_MAX_TOTAL_CC;
}

export function getProductionDependents(node: GraphNode): number {
  return node.metrics.productionDependents ?? node.metrics.fanIn;
}

export function isGodObjectNode(node: GraphNode): boolean {
  if (isDeclarativeContractNode(node)) return false;
  return node.loc > 300 && getProductionDependents(node) > 10;
}

export function getComplexityDensity(node: GraphNode): number {
  const effectiveLoc = Math.max(20, node.loc);
  const totalCC = node.metrics.totalFileCC ?? node.metrics.cyclomaticComplexity;
  const branches = Math.max(0, totalCC - 1);
  return Math.round((branches / effectiveLoc) * 1000) / 1000;
}

export function computeComplexityPenalty(node: GraphNode, weights: ScoringWeights): number {
  if (weights.complexityMultiplier <= 0 || weights.complexityCap <= 0) return 0;

  const scale = weights.complexityMultiplier / 1.5;
  const discounted = isDiscountedComplexityNode(node);

  if (node.metrics.ccMeasurementMode === 'fallback-density') {
    const density = getComplexityDensity(node);
    const healthyDensity = discounted ? DISCOUNTED_FALLBACK_DENSITY : HEALTHY_FALLBACK_DENSITY;
    if (density <= healthyDensity) return 0;
    const excessDensity = density - healthyDensity;
    const rawPenalty = (12 + excessDensity * 140) * scale;
    return Math.round(Math.min(weights.complexityCap, rawPenalty) * 10) / 10;
  }

  const maxCC = node.metrics.maxFunctionCC ?? node.metrics.cyclomaticComplexity;
  const healthyLimit = discounted ? DISCOUNTED_HEALTHY_MAX_FUNCTION_CC : HEALTHY_MAX_FUNCTION_CC;
  if (maxCC <= healthyLimit) return 0;

  const excess = maxCC - healthyLimit;
  const highCount = node.metrics.highComplexityFunctionsCount ?? 1;
  const extraComplexFns = Math.max(0, highCount - 1);
  const rawPenalty = (20 + excess * 1.6 + extraComplexFns * 3) * scale;
  return Math.round(Math.min(weights.complexityCap, rawPenalty) * 10) / 10;
}

function computeCyclePenalty(cycleLength: number, weights: ScoringWeights): number {
  if (cycleLength <= 1) return 0;
  return Math.min(
    weights.circularCap,
    weights.circularBase + (cycleLength - 2) * weights.circularStep,
  );
}

function computeFanInPenalty(node: GraphNode, weights: ScoringWeights): number {
  if (isDeclarativeContractNode(node)) return 0;
  const prodDependents = getProductionDependents(node);
  return Math.min(weights.fanInCap, Math.max(0, prodDependents - 10) * weights.fanInMultiplier);
}

function computeGodObjectPenalty(node: GraphNode, weights: ScoringWeights): number {
  return isGodObjectNode(node) ? weights.godObjectPenalty : 0;
}

function computeDomainInstabilityPenalty(node: GraphNode, weights: ScoringWeights): number {
  if (isDeclarativeContractNode(node)) return 0;
  return node.layer === 'domain' && getProductionDependents(node) > 15
    ? weights.domainInstabilityPenalty
    : 0;
}

export function calculateHealthScore(
  node: GraphNode,
  weights: ScoringWeights = DEFAULT_WEIGHTS,
): number {
  const raw =
    100 -
    computeComplexityPenalty(node, weights) -
    computeCyclePenalty(node.metrics.cycleLength, weights) -
    computeFanInPenalty(node, weights) -
    computeGodObjectPenalty(node, weights) -
    computeDomainInstabilityPenalty(node, weights);

  return Math.max(0, Math.min(100, Math.round(raw * 10) / 10));
}

export type HealthTier = 'green' | 'yellow' | 'red';

export function calculateOverallHealthScore(nodes: GraphNode[]): number {
  if (nodes.length === 0) return 100;

  let totalWeight = 0;
  let weightedSum = 0;

  for (const node of nodes) {
    const weight = Math.max(1, Math.trunc(node.loc) | 0);
    const safeScore = Math.min(100, Math.max(0, Number(node.healthScore) || 0));
    weightedSum += safeScore * weight;
    totalWeight += weight;
  }

  return Math.round(weightedSum / totalWeight);
}
