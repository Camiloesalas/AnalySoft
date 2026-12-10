/**
 * health-scorer.ts
 * Pure functions for calculating individual and aggregate health scores.
 * Extracted from core/src/index.ts to reduce cyclomatic complexity.
 */

import type { GraphNode, ScoringWeights } from '@analysoft/types';
import { DEFAULT_WEIGHTS } from './weights';

function isDiscountedNode(node: GraphNode): boolean {
  const role = node.frameworkRole ?? '';
  const uiOrParser = ['component', 'page', 'layout', 'boundary', 'parser', 'detector'].includes(role);
  const uiLang = ['tsx', 'jsx'].includes(node.language);
  const parserPath = /(?:parser|detector)/.test(node.id);
  return uiOrParser || uiLang || parserPath;
}

function computeComplexityPenalty(node: GraphNode, weights: ScoringWeights): number {
  const cc = node.metrics.cyclomaticComplexity;
  const effectiveCC = isDiscountedNode(node) ? cc * 0.6 : cc;
  return Math.min(weights.complexityCap, effectiveCC * weights.complexityMultiplier);
}

function computeCyclePenalty(cycleLength: number, weights: ScoringWeights): number {
  if (cycleLength <= 1) return 0;
  return Math.min(
    weights.circularCap,
    weights.circularBase + (cycleLength - 2) * weights.circularStep,
  );
}

function computeFanInPenalty(fanIn: number, weights: ScoringWeights): number {
  return Math.min(weights.fanInCap, Math.max(0, fanIn - 10) * weights.fanInMultiplier);
}

function computeGodObjectPenalty(node: GraphNode, weights: ScoringWeights): number {
  return node.loc > 300 && node.metrics.fanIn > 10 ? weights.godObjectPenalty : 0;
}

function computeDomainInstabilityPenalty(node: GraphNode, weights: ScoringWeights): number {
  return node.layer === 'domain' && node.metrics.fanIn > 15 ? weights.domainInstabilityPenalty : 0;
}

export function calculateHealthScore(
  node: GraphNode,
  weights: ScoringWeights = DEFAULT_WEIGHTS,
): number {
  const raw =
    100 -
    computeComplexityPenalty(node, weights) -
    computeCyclePenalty(node.metrics.cycleLength, weights) -
    computeFanInPenalty(node.metrics.fanIn, weights) -
    computeGodObjectPenalty(node, weights) -
    computeDomainInstabilityPenalty(node, weights);

  return Math.max(0, Math.min(100, raw));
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
