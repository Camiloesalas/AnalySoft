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
});
