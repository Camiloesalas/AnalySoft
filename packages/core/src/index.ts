/**
 * core/src/index.ts — Public API re-exporter.
 * Logic lives in health-scorer.ts, architecture-detector.ts and weights.ts.
 */

export {
  calculateHealthScore,
  calculateOverallHealthScore,
  computeComplexityPenalty,
  getComplexityDensity,
  getProductionDependents,
  isDeclarativeContractNode,
  isGodObjectNode,
  HEALTHY_MAX_FUNCTION_CC,
} from './health-scorer';
export type { HealthTier } from './health-scorer';

export { detectArchitecture } from './architecture-detector';
export type { ArchitectureScores } from './architecture-detector';

export { DEFAULT_WEIGHTS } from './weights';

export * from './neural';
export * from './advisor';
export * from './uml';
export * from './processes';
