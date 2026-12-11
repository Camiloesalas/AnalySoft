import type { ProjectGraph, GraphNode } from '@analysoft/types';
import { getRoleIcon, getRoleMeta } from '@/lib/icons';
import { healthColor, computeGroupedPresetPositions } from './graph-layout';

export function buildCytoscapeElements(
  graph: ProjectGraph,
  visibleNodes: GraphNode[],
  viewMode: 'grouped' | 'detailed',
) {
  const visibleNodeIds = new Set(visibleNodes.map((n) => n.id));
  const parentNodes: any[] = [];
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
            label: `📁 ${meta.category.toUpperCase()}`,
            isParent: true,
          },
        });
      }
    }
  }

  const presetPositions = viewMode === 'grouped' ? computeGroupedPresetPositions(visibleNodes) : null;

  const nodeElements = visibleNodes.map((n) => {
    const meta = getRoleMeta(n.frameworkRole);
    const iconUrl = getRoleIcon(n.frameworkRole);
    const fileName = n.id.split('/').pop() ?? n.id;
    const parentId = `group-${meta.category.replace(/\s+/g, '-').toLowerCase()}`;
    const pos = presetPositions?.get(n.id);

    return {
      data: {
        id: n.id,
        parent: viewMode === 'grouped' ? parentId : undefined,
        label: `${fileName}\n[${meta.displayName}]`,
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

  const edgeElements = graph.edges
    .filter((e) => visibleNodeIds.has(e.source) && visibleNodeIds.has(e.target))
    .map((e) => ({
      data: {
        id: `${e.source}->${e.target}`,
        source: e.source,
        target: e.target,
        isCircular: e.isCircular,
      },
    }));

  return [...parentNodes, ...nodeElements, ...edgeElements];
}
