/**
 * weights.ts
 * Default scoring weights, extracted from core/src/index.ts.
 */

import type { ScoringWeights } from '@analysoft/types';

export const DEFAULT_WEIGHTS: ScoringWeights = {
  complexityMultiplier: 1.5,
  complexityCap: 40,
  circularBase: 15,
  circularStep: 5,
  circularCap: 35,
  fanInMultiplier: 2,
  fanInCap: 20,
  godObjectPenalty: 15,
  domainInstabilityPenalty: 20,
};
