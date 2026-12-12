import { describe, expect, it } from 'vitest';
import type { GraphEdge, GraphNode, ProjectGraph } from '@analysoft/types';
import { computeGroupedPresetPositions } from '../graph-layout';
import { buildCytoscapeElements } from '../graph-elements-builder';
import { getCytoscapeStylesheet } from '../graph-stylesheet';
import { resolveLayoutConfig } from '../graph-layout-configs';

function makeNode(id: string, role: string): GraphNode {
  return {
    id,
    language: 'ts',
    frameworkRole: role,
    loc: 80,
    exports: ['run'],
    healthScore: 90,
    layer: 'application',
    packageScope: null,
    metrics: {
      fanIn: 1,
      fanOut: 1,
      productionDependents: 1,
      cyclomaticComplexity: 4,
      maxFunctionCC: 4,
      cycleLength: 1,
    },
  };
}

describe('Clean Node Graph Layout & Styling', () => {
  it('places architectural swimlanes left-to-right with non-overlapping card spacing', () => {
    const nodes = [
      makeNode('src/db/user.repo.ts', 'repository'),
      makeNode('src/app/auth.service.ts', 'service'),
      makeNode('src/api/auth.controller.ts', 'controller'),
      makeNode('src/ui/login.page.tsx', 'page'),
    ];
    const edges: GraphEdge[] = [
      { source: 'src/ui/login.page.tsx', target: 'src/api/auth.controller.ts', type: 'import', importedSymbols: [], isCircular: false },
      { source: 'src/api/auth.controller.ts', target: 'src/app/auth.service.ts', type: 'import', importedSymbols: [], isCircular: false },
      { source: 'src/app/auth.service.ts', target: 'src/db/user.repo.ts', type: 'import', importedSymbols: [], isCircular: false },
    ];

    const pos = computeGroupedPresetPositions(nodes, edges);
    expect(pos.get('src/ui/login.page.tsx')!.x).toBeLessThan(pos.get('src/api/auth.controller.ts')!.x);
    expect(pos.get('src/api/auth.controller.ts')!.x).toBeLessThan(pos.get('src/app/auth.service.ts')!.x);
    expect(pos.get('src/app/auth.service.ts')!.x).toBeLessThan(pos.get('src/db/user.repo.ts')!.x);
  });

  it('builds flat flow elements without parent boxes and filters self-loop edges', () => {
    const nodes = [
      makeNode('src/api/very-long-controller-name-example.ts', 'controller'),
      makeNode('src/app/service.ts', 'service'),
    ];
    const graph: ProjectGraph = {
      schemaVersion: '1.0.0',
      meta: {
        projectName: 'Demo',
        generatedAt: '2026-12-12T00:00:00.000Z',
        detectedFrameworks: ['nestjs'],
        detectedArchitecture: 'layered',
        architectureConfidence: 85,
        overallHealthScore: 90,
        parseErrors: [],
      },
      nodes,
      edges: [
        { source: nodes[0].id, target: nodes[1].id, type: 'import', importedSymbols: [], isCircular: false },
        { source: nodes[0].id, target: nodes[0].id, type: 'import', importedSymbols: [], isCircular: false },
      ],
    };

    const flowEls = buildCytoscapeElements(graph, nodes, 'flow');
    expect(flowEls.some((e) => e.data?.isParent)).toBe(false);
    // 2 nodes + 1 non-self edge
    expect(flowEls).toHaveLength(3);

    const groupedEls = buildCytoscapeElements(graph, nodes, 'grouped');
    expect(groupedEls.some((e) => e.data?.isParent)).toBe(true);
  });

  it('uses orthogonal taxi routing and clean dagre-lr config by default', () => {
    const style = getCytoscapeStylesheet({ cleanEdges: true, taxiDirection: 'rightward' });
    const edgeRule = style.find((s) => s.selector === 'edge');
    const edgeStyle = edgeRule?.style as Record<string, unknown> | undefined;
    expect(edgeStyle?.['curve-style']).toBe('taxi');
    expect(edgeStyle?.['taxi-direction']).toBe('rightward');

    const cfg = resolveLayoutConfig('flow', 'dagre-lr');
    expect(cfg.name).toBe('dagre');
    expect(cfg.rankDir).toBe('LR');
  });
});

