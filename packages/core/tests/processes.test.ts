import { describe, expect, it } from 'vitest';
import type { GraphNode, ProjectGraph } from '@analysoft/types';
import { calculateHealthScore, calculateOverallHealthScore } from '../src/health-scorer';
import { diagnoseProject } from '../src/advisor';
import {
  discoverProjectProcesses,
  extractProcessSlug,
  sliceGraphForProcess,
} from '../src/processes';

function makeNode(overrides: Partial<GraphNode> & { id: string }): GraphNode {
  const base: GraphNode = {
    language: 'ts',
    frameworkRole: 'service',
    loc: 110,
    exports: ['run'],
    healthScore: 100,
    layer: 'application',
    packageScope: 'package.json',
    metrics: {
      fanIn: 1,
      fanOut: 1,
      productionDependents: 1,
      cyclomaticComplexity: 4,
      maxFunctionCC: 4,
      highComplexityFunctionsCount: 0,
      functionCount: 4,
      totalFileCC: 10,
      ccMeasurementMode: 'ast-function',
      cycleLength: 1,
    },
    ...overrides,
  };
  return { ...base, healthScore: overrides.healthScore ?? calculateHealthScore(base) };
}

function buildPortalGraph(): ProjectGraph {
  const nodes: GraphNode[] = [
    // Shared NestJS DI module in src/auth/ wiring both controllers (must NOT collapse Login + Registro)
    makeNode({ id: 'src/auth/auth.module.ts', frameworkRole: 'module', layer: 'application' }),
    // Shared auth guard in src/auth/
    makeNode({ id: 'src/auth/auth.guard.ts', frameworkRole: 'guard', layer: 'infrastructure' }),
    // Process 1: Registro (all healthy)
    makeNode({ id: 'src/auth/register.controller.ts', frameworkRole: 'controller', layer: 'presentation' }),
    makeNode({ id: 'src/auth/register.service.ts', frameworkRole: 'service', layer: 'application' }),
    // Process 2: Login (has a risky high-CC service)
    makeNode({ id: 'src/auth/login.controller.ts', frameworkRole: 'controller', layer: 'presentation' }),
    makeNode({
      id: 'src/auth/login.service.ts',
      frameworkRole: 'service',
      layer: 'application',
      metrics: {
        fanIn: 1,
        fanOut: 1,
        productionDependents: 1,
        cyclomaticComplexity: 24,
        maxFunctionCC: 24,
        highComplexityFunctionsCount: 1,
        functionCount: 3,
        totalFileCC: 28,
        ccMeasurementMode: 'ast-function',
        cycleLength: 1,
      },
    }),
    // Shared repository used by both auth flows
    makeNode({ id: 'src/users/user.repository.ts', frameworkRole: 'repository', layer: 'infrastructure' }),
    // Process 3: Postulación a vacante (independent)
    makeNode({ id: 'src/vacancies/postulacion.controller.ts', frameworkRole: 'controller', layer: 'presentation' }),
    makeNode({ id: 'src/vacancies/postulacion.service.ts', frameworkRole: 'service', layer: 'application' }),
    makeNode({ id: 'src/vacancies/vacancy.repository.ts', frameworkRole: 'repository', layer: 'infrastructure' }),
  ];

  const edges: ProjectGraph['edges'] = [
    { source: 'src/auth/auth.module.ts', target: 'src/auth/register.controller.ts', type: 'import', importedSymbols: [], isCircular: false },
    { source: 'src/auth/auth.module.ts', target: 'src/auth/login.controller.ts', type: 'import', importedSymbols: [], isCircular: false },
    { source: 'src/auth/register.controller.ts', target: 'src/auth/register.service.ts', type: 'import', importedSymbols: [], isCircular: false },
    { source: 'src/auth/register.service.ts', target: 'src/users/user.repository.ts', type: 'import', importedSymbols: [], isCircular: false },
    { source: 'src/auth/login.controller.ts', target: 'src/auth/login.service.ts', type: 'import', importedSymbols: [], isCircular: false },
    { source: 'src/auth/login.service.ts', target: 'src/users/user.repository.ts', type: 'import', importedSymbols: [], isCircular: false },
    { source: 'src/vacancies/postulacion.controller.ts', target: 'src/vacancies/postulacion.service.ts', type: 'import', importedSymbols: [], isCircular: false },
    { source: 'src/vacancies/postulacion.service.ts', target: 'src/vacancies/vacancy.repository.ts', type: 'import', importedSymbols: [], isCircular: false },
  ];

  return {
    schemaVersion: '1.0.0',
    meta: {
      projectName: 'JobPortal',
      generatedAt: '2026-12-12T00:00:00.000Z',
      detectedFrameworks: ['nestjs'],
      detectedArchitecture: 'layered',
      architectureConfidence: 90,
      overallHealthScore: calculateOverallHealthScore(nodes),
      parseErrors: [],
    },
    nodes,
    edges,
    projectFiles: nodes.map((n) => ({ path: n.id, kind: 'code' as const })),
  };
}

describe('Process Discovery & Graph Slicing', () => {
  it('extracts clean process slugs and disambiguates action-verb handlers by domain folder', () => {
    expect(extractProcessSlug('src/auth/login.controller.ts')).toBe('login');
    expect(extractProcessSlug('app/register/page.tsx')).toBe('register');
    expect(extractProcessSlug('app/api/vacancies/apply/route.ts')).toBe('vacancies-apply');
    expect(extractProcessSlug('src/vacancies/postulacion.controller.ts')).toBe('postulacion');
    expect(extractProcessSlug('src/users/export.controller.ts')).toBe('users-export');
    expect(extractProcessSlug('src/orders/export.controller.ts')).toBe('orders-export');
    expect(extractProcessSlug('src/payments/webhook.controller.ts')).toBe('payments-webhook');
  });

  it('isolates sibling processes in the same folder even when a DI module wires both controllers', () => {
    const graph = buildPortalGraph();
    const originalNodeCount = graph.nodes.length;
    const originalEdgeCount = graph.edges.length;
    const processes = discoverProjectProcesses(graph);

    expect(processes.length).toBe(3);
    expect(processes.map((p) => p.index)).toEqual([1, 2, 3]);

    const loginProc = processes.find((p) => p.id === 'login')!;
    const registerProc = processes.find((p) => p.id === 'register')!;
    const applyProc = processes.find((p) => p.id === 'postulacion')!;

    expect(loginProc.name).toBe('Login');
    expect(registerProc.name).toBe('Registro');
    expect(applyProc.name).toBe('Postulacion');

    // Login slice excludes register.controller.ts, register.service.ts, and auth.module.ts
    const loginGraph = sliceGraphForProcess(graph, loginProc);
    const loginIds = loginGraph.nodes.map((n) => n.id);
    expect(loginIds).toContain('src/auth/login.controller.ts');
    expect(loginIds).toContain('src/auth/login.service.ts');
    expect(loginIds).toContain('src/users/user.repository.ts');
    expect(loginIds).toContain('src/auth/auth.guard.ts');
    expect(loginIds).not.toContain('src/auth/register.controller.ts');
    expect(loginIds).not.toContain('src/auth/register.service.ts');
    expect(loginIds).not.toContain('src/auth/auth.module.ts');
    expect(loginIds).not.toContain('src/vacancies/postulacion.controller.ts');
    expect(loginGraph.projectFiles?.map((f) => f.path)).toEqual(loginIds);

    const loginDiag = diagnoseProject(loginGraph);
    expect(loginDiag.recommendations.some((r) => r.targetNodeIds.includes('src/auth/login.service.ts'))).toBe(true);

    // Registro slice is NOT polluted by Login's risky login.service.ts and stays healthy
    const registerGraph = sliceGraphForProcess(graph, registerProc);
    const registerIds = registerGraph.nodes.map((n) => n.id);
    expect(registerIds).toContain('src/auth/register.controller.ts');
    expect(registerIds).toContain('src/auth/register.service.ts');
    expect(registerIds).not.toContain('src/auth/login.controller.ts');
    expect(registerIds).not.toContain('src/auth/login.service.ts');
    expect(diagnoseProject(registerGraph).verdict).toBe('healthy');

    // Immutability check: original graph was not mutated
    expect(graph.nodes).toHaveLength(originalNodeCount);
    expect(graph.edges).toHaveLength(originalEdgeCount);
    expect(graph.meta.projectName).toBe('JobPortal');
  });

  it('handles empty graphs safely without throwing', () => {
    const emptyGraph: ProjectGraph = {
      schemaVersion: '1.0.0',
      meta: {
        projectName: 'Empty',
        generatedAt: '2026-12-12T00:00:00.000Z',
        detectedFrameworks: [],
        detectedArchitecture: 'unclassified',
        architectureConfidence: 0,
        overallHealthScore: 100,
        parseErrors: [],
      },
      nodes: [],
      edges: [],
    };
    expect(discoverProjectProcesses(emptyGraph)).toEqual([]);
  });

  it('stops process expansion at shared base hubs, type-only imports, and ignores tooling/fixture entrypoints', () => {
    const extraRepos = Array.from({ length: 16 }, (_, i) =>
      makeNode({
        id: `src/repositories/extra-${i}.repository.ts`,
        frameworkRole: 'repository',
        layer: 'infrastructure',
      }),
    );

    const nodes: GraphNode[] = [
      makeNode({ id: 'src/controllers/album.controller.ts', frameworkRole: 'controller', layer: 'presentation' }),
      makeNode({ id: 'src/services/album.service.ts', frameworkRole: 'service', layer: 'application' }),
      makeNode({ id: 'src/repositories/album.repository.ts', frameworkRole: 'repository', layer: 'infrastructure' }),
      makeNode({ id: 'src/controllers/payment.controller.ts', frameworkRole: 'controller', layer: 'presentation' }),
      makeNode({ id: 'src/services/payment.service.ts', frameworkRole: 'service', layer: 'application' }),
      makeNode({ id: 'src/repositories/payment.repository.ts', frameworkRole: 'repository', layer: 'infrastructure' }),
      // Shared base service that wires 16 unrelated repositories (like Immich's base.service.ts)
      makeNode({ id: 'src/services/base.service.ts', frameworkRole: 'service', layer: 'application' }),
      // Pure types file linked via type-import
      makeNode({ id: 'src/types.ts', frameworkRole: 'unclassified', layer: null }),
      // Tooling/fixture CLI scripts that should NOT show up as business processes
      makeNode({ id: 'src/bin/sync-open-api.ts', frameworkRole: 'cli', layer: 'presentation' }),
      makeNode({ id: 'src/bin/metadata-fixtures.ts', frameworkRole: 'cli', layer: 'presentation' }),
      ...extraRepos,
    ];

    const edges: ProjectGraph['edges'] = [
      { source: 'src/controllers/album.controller.ts', target: 'src/services/album.service.ts', type: 'import', importedSymbols: [], isCircular: false },
      { source: 'src/services/album.service.ts', target: 'src/repositories/album.repository.ts', type: 'import', importedSymbols: [], isCircular: false },
      { source: 'src/services/album.service.ts', target: 'src/services/base.service.ts', type: 'import', importedSymbols: [], isCircular: false },
      { source: 'src/services/album.service.ts', target: 'src/types.ts', type: 'type-import', importedSymbols: [], isCircular: false },
      { source: 'src/types.ts', target: 'src/repositories/payment.repository.ts', type: 'type-import', importedSymbols: [], isCircular: false },
      { source: 'src/controllers/payment.controller.ts', target: 'src/services/payment.service.ts', type: 'import', importedSymbols: [], isCircular: false },
      { source: 'src/services/payment.service.ts', target: 'src/repositories/payment.repository.ts', type: 'import', importedSymbols: [], isCircular: false },
      { source: 'src/services/payment.service.ts', target: 'src/services/base.service.ts', type: 'import', importedSymbols: [], isCircular: false },
      ...extraRepos.map((repo) => ({
        source: 'src/services/base.service.ts',
        target: repo.id,
        type: 'import' as const,
        importedSymbols: [],
        isCircular: false,
      })),
    ];

    const graph: ProjectGraph = {
      schemaVersion: '1.0.0',
      meta: {
        projectName: 'HubHeavyApp',
        generatedAt: '2026-12-12T00:00:00.000Z',
        detectedFrameworks: ['nestjs'],
        detectedArchitecture: 'layered',
        architectureConfidence: 85,
        overallHealthScore: calculateOverallHealthScore(nodes),
        parseErrors: [],
      },
      nodes,
      edges,
    };

    const processes = discoverProjectProcesses(graph);
    const ids = processes.map((p) => p.id);
    expect(ids).toContain('album');
    expect(ids).toContain('payment');
    expect(ids).not.toContain('sync-open-api');
    expect(ids).not.toContain('metadata-fixtures');

    const album = processes.find((p) => p.id === 'album')!;
    expect(album.nodeIds).toContain('src/controllers/album.controller.ts');
    expect(album.nodeIds).toContain('src/services/album.service.ts');
    expect(album.nodeIds).toContain('src/repositories/album.repository.ts');
    // Global shared contracts/bases (base.service.ts, types.ts) and unrelated repos do not bloat the Album process slice
    expect(album.nodeIds).not.toContain('src/services/base.service.ts');
    expect(album.nodeIds).not.toContain('src/types.ts');
    expect(album.nodeIds).not.toContain('src/repositories/extra-0.repository.ts');
    expect(album.nodeIds).not.toContain('src/repositories/payment.repository.ts');
    expect(album.fileCount).toBe(3);
  });

  it('preserves business validation services and expands runtime paths even when a node is first seen via type-import', () => {
    const nodes: GraphNode[] = [
      makeNode({ id: 'src/orders/orders.controller.ts', frameworkRole: 'controller', layer: 'presentation' }),
      makeNode({ id: 'src/orders/orders.service.ts', frameworkRole: 'service', layer: 'application' }),
      makeNode({ id: 'src/orders/validation.service.ts', frameworkRole: 'service', layer: 'application' }),
      makeNode({ id: 'src/orders/orders.repository.ts', frameworkRole: 'repository', layer: 'infrastructure' }),
    ];
    const edges: ProjectGraph['edges'] = [
      // Controller hits validation.service via type-import first, then orders.service calls it at runtime
      { source: 'src/orders/orders.controller.ts', target: 'src/orders/validation.service.ts', type: 'type-import', importedSymbols: [], isCircular: false },
      { source: 'src/orders/orders.controller.ts', target: 'src/orders/orders.service.ts', type: 'import', importedSymbols: [], isCircular: false },
      { source: 'src/orders/orders.service.ts', target: 'src/orders/validation.service.ts', type: 'import', importedSymbols: [], isCircular: false },
      { source: 'src/orders/validation.service.ts', target: 'src/orders/orders.repository.ts', type: 'import', importedSymbols: [], isCircular: false },
    ];
    const graph: ProjectGraph = {
      schemaVersion: '1.0.0',
      meta: {
        projectName: 'OrdersApp',
        generatedAt: '2026-12-12T00:00:00.000Z',
        detectedFrameworks: ['nestjs'],
        detectedArchitecture: 'layered',
        architectureConfidence: 90,
        overallHealthScore: calculateOverallHealthScore(nodes),
        parseErrors: [],
      },
      nodes,
      edges,
    };

    const processes = discoverProjectProcesses(graph);
    const orders = processes.find((p) => p.id === 'orders')!;
    expect(orders.nodeIds).toEqual([
      'src/orders/orders.controller.ts',
      'src/orders/orders.repository.ts',
      'src/orders/orders.service.ts',
      'src/orders/validation.service.ts',
    ]);
  });
});
