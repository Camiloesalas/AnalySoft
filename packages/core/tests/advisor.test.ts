import { describe, expect, it } from 'vitest';
import type { GraphNode, ProjectGraph } from '@analysoft/types';
import { calculateHealthScore, calculateOverallHealthScore } from '../src/health-scorer';
import { diagnoseNode, diagnoseProject } from '../src/advisor';

function makeNode(overrides: Partial<GraphNode> & { id: string }): GraphNode {
  const base: GraphNode = {
    language: 'ts',
    frameworkRole: 'service',
    loc: 120,
    exports: ['run'],
    healthScore: 100,
    layer: 'application',
    packageScope: null,
    metrics: { fanIn: 2, fanOut: 1, cyclomaticComplexity: 4, cycleLength: 1 },
    ...overrides,
  };
  return { ...base, healthScore: overrides.healthScore ?? calculateHealthScore(base) };
}

function makeGraph(nodes: GraphNode[], edges: ProjectGraph['edges']): ProjectGraph {
  return {
    schemaVersion: '1.0.0',
    meta: {
      projectName: 'TestApp',
      generatedAt: '2026-12-06T00:00:00.000Z',
      detectedFrameworks: ['nestjs'],
      detectedArchitecture: 'layered',
      architectureConfidence: 85,
      overallHealthScore: calculateOverallHealthScore(nodes),
      parseErrors: [],
    },
    nodes,
    edges,
  };
}

describe('Health Advisor Engine', () => {
  it('explains why a critical God Object in a cycle hurts connected files and computes blast radius', () => {
    const godNode = makeNode({
      id: 'src/domain/order-engine.ts',
      layer: 'domain',
      loc: 480,
      metrics: { fanIn: 16, fanOut: 2, cyclomaticComplexity: 24, cycleLength: 2 },
    });
    const controller = makeNode({
      id: 'src/presentation/order.controller.ts',
      layer: 'presentation',
      loc: 90,
      metrics: { fanIn: 1, fanOut: 1, cyclomaticComplexity: 3, cycleLength: 2 },
    });
    const infra = makeNode({
      id: 'src/infrastructure/db.ts',
      layer: 'infrastructure',
      loc: 80,
      metrics: { fanIn: 1, fanOut: 0, cyclomaticComplexity: 2, cycleLength: 1 },
    });
    const page = makeNode({
      id: 'src/presentation/order-page.tsx',
      language: 'tsx',
      layer: 'presentation',
      loc: 60,
      metrics: { fanIn: 0, fanOut: 1, cyclomaticComplexity: 2, cycleLength: 1 },
    });

    const graph = makeGraph(
      [godNode, controller, infra, page],
      [
        { source: controller.id, target: godNode.id, type: 'import', isCircular: true, importedSymbols: [] },
        { source: godNode.id, target: controller.id, type: 'import', isCircular: true, importedSymbols: [] },
        { source: godNode.id, target: infra.id, type: 'import', isCircular: false, importedSymbols: [] },
        { source: page.id, target: controller.id, type: 'import', isCircular: false, importedSymbols: [] },
      ],
    );

    const nodeDiag = diagnoseNode(godNode, graph);
    expect(nodeDiag.verdict).toBe('critical');
    expect(nodeDiag.verdictLabel).toBe('Crítico');
    expect(nodeDiag.penalties.map((p) => p.factor)).toContain('complexity');
    expect(nodeDiag.penalties.map((p) => p.factor)).toContain('cycle');
    expect(nodeDiag.penalties.map((p) => p.factor)).toContain('godObject');
    expect(nodeDiag.penalties.map((p) => p.factor)).toContain('domainInstability');
    expect(nodeDiag.blastRadiusCount).toBe(2); // controller + page
    expect(nodeDiag.impactsOnOthers[0].isCircular).toBe(true);
    expect(nodeDiag.dependsOnRisks.some((d) => d.reason.includes('Inversión de capa'))).toBe(true);

    const projectDiag = diagnoseProject(graph);
    expect(projectDiag.verdict).toBe('critical');
    expect(projectDiag.recommendations.map((r) => r.id)).toContain('break-cycles');
    expect(projectDiag.recommendations.map((r) => r.id)).toContain('split-god-objects');
    expect(projectDiag.recommendations.map((r) => r.id)).toContain('fix-layer-inversions');
    expect(projectDiag.topOffenders[0].nodeId).toBe(godNode.id);
  });

  it('provides positive feedback and polish suggestions for a healthy project', () => {
    const a = makeNode({ id: 'src/core/calc.ts', metrics: { fanIn: 2, fanOut: 0, cyclomaticComplexity: 3, cycleLength: 1 } });
    const b = makeNode({ id: 'src/app/service.ts', metrics: { fanIn: 0, fanOut: 1, cyclomaticComplexity: 4, cycleLength: 1 } });
    const graph = makeGraph([a, b], [{ source: b.id, target: a.id, type: 'import', isCircular: false, importedSymbols: [] }]);

    const diagA = diagnoseNode(a, graph);
    expect(diagA.verdict).toBe('healthy');
    expect(diagA.verdictLabel).toBe('Sano');
    expect(diagA.summary).toContain('Es Sano');
    expect(diagA.impactsOnOthers[0].riskLevel).toBe('low');

    const projDiag = diagnoseProject(graph);
    expect(projDiag.verdict).toBe('healthy');
    expect(projDiag.recommendations[0].id).toBe('maintain-excellence');
  });

  it('classifies risky nodes (50-79) and warns consumers about dependency risk', () => {
    const risky = makeNode({
      id: 'src/app/billing.ts',
      loc: 180,
      metrics: { fanIn: 1, fanOut: 0, cyclomaticComplexity: 18, cycleLength: 1 },
    });
    const consumer = makeNode({
      id: 'src/app/checkout.ts',
      loc: 90,
      metrics: { fanIn: 0, fanOut: 1, cyclomaticComplexity: 3, cycleLength: 1 },
    });
    const graph = makeGraph([risky, consumer], [{ source: consumer.id, target: risky.id, type: 'import', isCircular: false, importedSymbols: [] }]);

    const riskyDiag = diagnoseNode(risky, graph);
    expect(riskyDiag.verdict).toBe('risky');
    expect(riskyDiag.summary).toContain('Es Riesgoso');
    expect(riskyDiag.impactsOnOthers[0].riskLevel).toBe('medium');

    const consumerDiag = diagnoseNode(consumer, graph);
    expect(consumerDiag.dependsOnRisks[0].riskLevel).toBe('medium');
    expect(consumerDiag.dependsOnRisks[0].reason).toContain('módulo riesgoso');
  });
});

