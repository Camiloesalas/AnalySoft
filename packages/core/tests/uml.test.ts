import { describe, expect, it } from 'vitest';
import type { ProjectGraph } from '@analysoft/types';
import { buildUmlModel, serializeToMermaid, serializeToPlantUml } from '../src/uml';

const sampleGraph: ProjectGraph = {
  schemaVersion: '1.0.0',
  meta: {
    projectName: 'BillingPlatform',
    generatedAt: '2026-12-06T00:00:00.000Z',
    detectedFrameworks: ['nestjs'],
    detectedArchitecture: 'layered',
    architectureConfidence: 90,
    overallHealthScore: 86,
    parseErrors: [],
  },
  nodes: [
    {
      id: 'apps/api/src/orders/order.controller.ts',
      language: 'ts',
      frameworkRole: 'controller',
      loc: 80,
      exports: ['OrderController'],
      healthScore: 94,
      layer: 'presentation',
      packageScope: 'orders',
      metrics: { fanIn: 0, fanOut: 1, cyclomaticComplexity: 3, cycleLength: 1 },
    },
    {
      id: 'apps/api/src/orders/order.service.ts',
      language: 'ts',
      frameworkRole: 'service',
      loc: 150,
      exports: ['OrderService', 'createOrder'],
      healthScore: 76,
      layer: 'domain',
      packageScope: 'orders',
      metrics: { fanIn: 1, fanOut: 1, cyclomaticComplexity: 10, cycleLength: 1 },
    },
    {
      id: 'apps/api/src/db/order.repo.ts',
      language: 'ts',
      frameworkRole: 'repository',
      loc: 110,
      exports: ['OrderRepository'],
      healthScore: 91,
      layer: 'infrastructure',
      packageScope: 'db',
      metrics: { fanIn: 1, fanOut: 1, cyclomaticComplexity: 4, cycleLength: 2 },
    },
  ],
  edges: [
    {
      source: 'apps/api/src/orders/order.controller.ts',
      target: 'apps/api/src/orders/order.service.ts',
      type: 'import',
      isCircular: false,
      importedSymbols: ['OrderService'],
    },
    {
      source: 'apps/api/src/orders/order.service.ts',
      target: 'apps/api/src/db/order.repo.ts',
      type: 'import',
      isCircular: false,
      importedSymbols: ['OrderRepository'],
    },
    {
      source: 'apps/api/src/db/order.repo.ts',
      target: 'apps/api/src/orders/order.service.ts',
      type: 'import',
      isCircular: true,
      importedSymbols: ['createOrder'],
    },
  ],
};

describe('UML & PlantUML Generator', () => {
  it('builds macro component UML and serializes valid PlantUML + Mermaid', () => {
    const model = buildUmlModel(sampleGraph, { diagramType: 'component', scopeMode: 'macro' });
    expect(model.entities).toHaveLength(2);
    expect(model.relations.length).toBeGreaterThanOrEqual(2);

    const puml = serializeToPlantUml(model);
    expect(puml).toContain('@startuml');
    expect(puml).toContain('@enduml');
    expect(puml).toContain('component "orders');
    expect(puml).toContain('[CIRCULAR]');

    const mermaid = serializeToMermaid(model);
    expect(mermaid).toContain('flowchart LR');
    expect(mermaid).toContain('subgraph');
  });

  it('builds class UML with exports, layer inversion markers, and package/focus scopes', () => {
    const pkgModel = buildUmlModel(sampleGraph, {
      diagramType: 'class',
      scopeMode: 'package',
      packageFilter: 'orders',
    });
    expect(pkgModel.entities).toHaveLength(2);

    const focusModel = buildUmlModel(sampleGraph, {
      diagramType: 'class',
      scopeMode: 'focus',
      focusNodeId: 'apps/api/src/orders/order.service.ts',
    });
    expect(focusModel.entities).toHaveLength(3);
    expect(focusModel.relations.some((r) => r.isLayerInversion)).toBe(true);

    const puml = serializeToPlantUml(focusModel);
    expect(puml).toContain('class "order.service"');
    expect(puml).toContain('+ OrderService');
    expect(puml).toContain('[CAPA]');

    const mermaid = serializeToMermaid(focusModel);
    expect(mermaid).toContain('classDiagram');
    expect(mermaid).toContain('+OrderService');
  });

  it('builds sequence UML starting from controller and serializes PlantUML + Mermaid', () => {
    const seqModel = buildUmlModel(sampleGraph, { diagramType: 'sequence', scopeMode: 'macro' });
    expect(seqModel.sequenceSteps.length).toBeGreaterThanOrEqual(2);
    expect(seqModel.sequenceSteps[0].order).toBe(1);

    const puml = serializeToPlantUml(seqModel);
    expect(puml).toContain('participant');
    expect(puml).toContain('->');

    const mermaid = serializeToMermaid(seqModel);
    expect(mermaid).toContain('sequenceDiagram');
    expect(mermaid).toContain('->>');
  });
});

