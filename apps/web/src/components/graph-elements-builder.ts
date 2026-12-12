import type { ElementDefinition } from 'cytoscape';
import type { ProjectGraph, GraphNode } from '@analysoft/types';
import { getRoleIcon, getRoleMeta } from '@/lib/icons';
import { healthColor, computeGroupedPresetPositions } from './graph-layout';
import type { GraphViewMode } from './graph-layout-configs';

function truncateLabel(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1)}…`;
}

export function buildCytoscapeElements(
  graph: ProjectGraph,
  visibleNodes: GraphNode[],
  viewMode: GraphViewMode,
): ElementDefinition[] {
  const visibleNodeIds = new Set(visibleNodes.map((n) => n.id));
  const visibleEdges = graph.edges.filter(
    (e) => e.source !== e.target && visibleNodeIds.has(e.source) && visibleNodeIds.has(e.target),
  );

  const parentNodes: ElementDefinition[] = [];
  const parentIds = new Set<string>();

  if (viewMode === 'grouped') {
    for (const n of visibleNodes) {
      const meta = getRoleMeta(n.frameworkRole);
      const parentId = `group-${meta.category.replace(/\s+/g, '-').toLowerCase()}`;
      if (!parentIds.has(parentId)) {
        parentIds.add(parentId);
        parentNodes.push({
          data: {
            id: parentId,
            label: meta.category.toUpperCase(),
            isParent: true,
          },
        });
      }
    }
  }

  const presetPositions =
    viewMode === 'grouped' ? computeGroupedPresetPositions(visibleNodes, visibleEdges) : null;

  const nodeElements: ElementDefinition[] = visibleNodes.map((n) => {
    const meta = getRoleMeta(n.frameworkRole);
    const iconUrl = getRoleIcon(n.frameworkRole);
    const fileName = truncateLabel(n.id.split('/').pop() ?? n.id, 20);
    const roleShort = truncateLabel(meta.displayName, 20);
    const parentId = `group-${meta.category.replace(/\s+/g, '-').toLowerCase()}`;
    const pos = presetPositions?.get(n.id);

    return {
      data: {
        id: n.id,
        parent: viewMode === 'grouped' ? parentId : undefined,
        label: `${fileName}\n${roleShort}`,
        fullPath: n.id,
        health: n.healthScore,
        color: healthColor(n.healthScore),
        icon: iconUrl,
        role: n.frameworkRole ?? 'unclassified',
        category: meta.category,
        displayName: meta.displayName,
        loc: n.loc,
        fanIn: n.metrics.productionDependents ?? n.metrics.fanIn,
        fanOut: n.metrics.fanOut,
        complexity: n.metrics.maxFunctionCC ?? n.metrics.cyclomaticComplexity,
        inCycle: n.metrics.cycleLength > 1,
        cycleLength: n.metrics.cycleLength,
      },
      position: pos ? { x: pos.x, y: pos.y } : undefined,
    };
  });

  const edgeElements: ElementDefinition[] = visibleEdges.map((e) => ({
    data: {
      id: `${e.source}->${e.target}`,
      source: e.source,
      target: e.target,
      isCircular: e.isCircular,
    },
  }));

  return [...parentNodes, ...nodeElements, ...edgeElements];
}
