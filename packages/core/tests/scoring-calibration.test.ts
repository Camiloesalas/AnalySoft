import { describe, expect, it } from 'vitest';
import type { GraphNode } from '@analysoft/types';
import {
  calculateHealthScore,
  computeComplexityPenalty,
  isGodObjectNode,
} from '../src/health-scorer';
import { DEFAULT_WEIGHTS } from '../src/weights';
import { computePenaltyBreakdown } from '../src/advisor/penalty-breakdown';

function makeNode(overrides: Partial<GraphNode> = {}): GraphNode {
  return {
    id: 'src/lib/sample.ts',
    language: 'ts',
    frameworkRole: 'util',
    loc: 215,
    exports: ['a'],
    healthScore: 100,
    layer: 'application',
    packageScope: null,
    metrics: {
      fanIn: 2,
      fanOut: 1,
      productionDependents: 2,
      testDependents: 0,
      cyclomaticComplexity: 10,
      maxFunctionCC: 10,
      avgFunctionCC: 4.5,
      highComplexityFunctionsCount: 0,
      functionCount: 18,
      totalFileCC: 66,
      ccMeasurementMode: 'ast-function',
      cycleLength: 1,
    },
    ...overrides,
  };
}

describe('Per-function CC & productionDependents scoring calibration', () => {
  it('gives 0 complexity penalty for a 215 LOC file with 18 clean functions (maxFunctionCC=10, totalFileCC=66)', () => {
    const node = makeNode();
    expect(computeComplexityPenalty(node, DEFAULT_WEIGHTS)).toBe(0);
    expect(calculateHealthScore(node, DEFAULT_WEIGHTS)).toBe(100);
    expect(computePenaltyBreakdown(node, DEFAULT_WEIGHTS)).toHaveLength(0);
  });

  it('penalizes functions exceeding maxFunctionCC > 15 and scales with highComplexityFunctionsCount', () => {
    const risky = makeNode({
      metrics: {
        fanIn: 1,
        fanOut: 1,
        productionDependents: 1,
        cyclomaticComplexity: 18,
        maxFunctionCC: 18,
        avgFunctionCC: 9,
        highComplexityFunctionsCount: 1,
        functionCount: 4,
        totalFileCC: 34,
        ccMeasurementMode: 'ast-function',
        cycleLength: 1,
      },
    });
    const riskyScore = calculateHealthScore(risky, DEFAULT_WEIGHTS);
    expect(riskyScore).toBeGreaterThanOrEqual(50);
    expect(riskyScore).toBeLessThan(80);

    const breakdown = computePenaltyBreakdown(risky, DEFAULT_WEIGHTS);
    expect(breakdown[0].factor).toBe('complexity');
    expect(breakdown[0].label).toContain('Max CC por función');

    const critical = makeNode({
      metrics: {
        ...risky.metrics,
        cyclomaticComplexity: 28,
        maxFunctionCC: 28,
        highComplexityFunctionsCount: 2,
      },
    });
    expect(computeComplexityPenalty(critical, DEFAULT_WEIGHTS)).toBe(40);
  });

  it('uses proportional branch density in fallback-density mode instead of fixed CC <= 13', () => {
    const cleanRuby = makeNode({
      id: 'lib/helpers.rb',
      language: 'rb',
      loc: 200,
      metrics: {
        fanIn: 1,
        fanOut: 0,
        productionDependents: 1,
        cyclomaticComplexity: 25,
        totalFileCC: 25,
        ccMeasurementMode: 'fallback-density',
        cycleLength: 1,
      },
    });
    // 24 branches / 200 LOC = 0.12 <= 0.16 => healthy!
    expect(computeComplexityPenalty(cleanRuby, DEFAULT_WEIGHTS)).toBe(0);
    expect(calculateHealthScore(cleanRuby, DEFAULT_WEIGHTS)).toBe(100);

    const denseRuby = makeNode({
      id: 'lib/dense.rb',
      language: 'rb',
      loc: 80,
      metrics: {
        fanIn: 1,
        fanOut: 0,
        productionDependents: 1,
        cyclomaticComplexity: 32,
        totalFileCC: 32,
        ccMeasurementMode: 'fallback-density',
        cycleLength: 1,
      },
    });
    expect(computeComplexityPenalty(denseRuby, DEFAULT_WEIGHTS)).toBeGreaterThan(20);
    const breakdown = computePenaltyBreakdown(denseRuby, DEFAULT_WEIGHTS);
    expect(breakdown[0].label).toContain('Densidad de complejidad');
  });

  it('evaluates God Object exclusively on productionDependents, ignoring testDependents', () => {
    const heavilyTested = makeNode({
      loc: 380,
      metrics: {
        fanIn: 3,
        fanOut: 1,
        productionDependents: 3,
        testDependents: 20,
        cyclomaticComplexity: 6,
        maxFunctionCC: 6,
        ccMeasurementMode: 'ast-function',
        cycleLength: 1,
      },
    });
    expect(isGodObjectNode(heavilyTested)).toBe(false);
    expect(calculateHealthScore(heavilyTested, DEFAULT_WEIGHTS)).toBe(100);
  });

  it('exempts low-complexity declarative contracts (enum.ts, types.ts, constants.ts, DTOs) from God Object and fan-in penalties', () => {
    const enumFile = makeNode({
      id: 'src/enum.ts',
      frameworkRole: 'unclassified',
      layer: null,
      loc: 1387,
      metrics: {
        fanIn: 223,
        fanOut: 0,
        productionDependents: 223,
        testDependents: 132,
        cyclomaticComplexity: 1,
        maxFunctionCC: 1,
        ccMeasurementMode: 'ast-function',
        cycleLength: 1,
      },
    });
    expect(isGodObjectNode(enumFile)).toBe(false);
    expect(calculateHealthScore(enumFile, DEFAULT_WEIGHTS)).toBe(100);
    expect(computePenaltyBreakdown(enumFile, DEFAULT_WEIGHTS)).toHaveLength(0);

    const dtoFile = makeNode({
      id: 'src/dtos/config.dto.ts',
      frameworkRole: 'dto',
      layer: 'presentation',
      loc: 945,
      metrics: {
        fanIn: 27,
        fanOut: 2,
        productionDependents: 27,
        cyclomaticComplexity: 12,
        maxFunctionCC: 12,
        ccMeasurementMode: 'ast-function',
        cycleLength: 1,
      },
    });
    expect(isGodObjectNode(dtoFile)).toBe(false);
    expect(calculateHealthScore(dtoFile, DEFAULT_WEIGHTS)).toBe(100);
    expect(computePenaltyBreakdown(dtoFile, DEFAULT_WEIGHTS)).toHaveLength(0);

    // An overly complex DTO (maxCC > 15) is still penalized for complexity
    const complexDto = makeNode({
      ...dtoFile,
      id: 'src/dtos/overcomplex.dto.ts',
      metrics: {
        ...dtoFile.metrics,
        cyclomaticComplexity: 20,
        maxFunctionCC: 20,
        highComplexityFunctionsCount: 1,
      },
    });
    expect(calculateHealthScore(complexDto, DEFAULT_WEIGHTS)).toBeLessThan(80);

    // If someone puts complex control flow (maxCC > 5) inside types.ts, it is NOT exempt
    const complexTypesFile = makeNode({
      id: 'src/types.ts',
      frameworkRole: 'unclassified',
      layer: null,
      loc: 420,
      metrics: {
        fanIn: 25,
        fanOut: 2,
        productionDependents: 25,
        cyclomaticComplexity: 18,
        maxFunctionCC: 18,
        highComplexityFunctionsCount: 1,
        ccMeasurementMode: 'ast-function',
        cycleLength: 1,
      },
    });
    expect(isGodObjectNode(complexTypesFile)).toBe(true);
    expect(calculateHealthScore(complexTypesFile, DEFAULT_WEIGHTS)).toBeLessThan(80);

    // A logic-heavy domain engine (`role='entity'`) with many small functions (totalFileCC=120) must NOT be exempted
    const domainGodObject = makeNode({
      id: 'src/core/billing-engine.ts',
      frameworkRole: 'entity',
      layer: 'domain',
      loc: 600,
      metrics: {
        fanIn: 20,
        fanOut: 8,
        productionDependents: 20,
        cyclomaticComplexity: 4,
        maxFunctionCC: 4,
        functionCount: 40,
        totalFileCC: 120,
        ccMeasurementMode: 'ast-function',
        cycleLength: 1,
      },
    });
    expect(isGodObjectNode(domainGodObject)).toBe(true);
    expect(calculateHealthScore(domainGodObject, DEFAULT_WEIGHTS)).toBeLessThan(60);

    // Clean fallback-density DTO (Swift/Ruby serializer) with low branch density is still exempt
    const fallbackDto = makeNode({
      id: 'app/serializers/user.rb',
      language: 'rb',
      frameworkRole: 'dto',
      layer: 'presentation',
      loc: 350,
      metrics: {
        fanIn: 18,
        fanOut: 1,
        productionDependents: 18,
        cyclomaticComplexity: 17,
        totalFileCC: 17,
        ccMeasurementMode: 'fallback-density',
        cycleLength: 1,
      },
    });
    expect(isGodObjectNode(fallbackDto)).toBe(false);
    expect(calculateHealthScore(fallbackDto, DEFAULT_WEIGHTS)).toBe(100);

    // Pure Pydantic / FastAPI `schemas.py` (maxCC=1, totalCC=1) is a declarative contract, not domain instability
    const pydanticSchemas = makeNode({
      id: 'machine-learning/immich_ml/schemas.py',
      language: 'py',
      frameworkRole: 'entity',
      layer: 'domain',
      loc: 161,
      metrics: {
        fanIn: 18,
        fanOut: 0,
        productionDependents: 18,
        cyclomaticComplexity: 1,
        maxFunctionCC: 1,
        totalFileCC: 1,
        ccMeasurementMode: 'ast-function',
        cycleLength: 1,
      },
    });
    expect(isGodObjectNode(pydanticSchemas)).toBe(false);
    expect(calculateHealthScore(pydanticSchemas, DEFAULT_WEIGHTS)).toBe(100);
    expect(computePenaltyBreakdown(pydanticSchemas, DEFAULT_WEIGHTS)).toHaveLength(0);
  });
});

