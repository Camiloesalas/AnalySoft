import type { GraphNode, ProjectGraph } from '@analysoft/types';
import type { UmlEntity, UmlModel, UmlRelation } from './uml-types';
import { extractGroupKey, sanitizeUmlAlias, shortEntityName } from './uml-naming';

function buildGroupEntities(
  topGroups: string[],
  groupNodes: Map<string, GraphNode[]>,
): { entities: UmlEntity[]; aliasMap: Map<string, string> } {
  const aliasMap = new Map<string, string>();
  const entities: UmlEntity[] = topGroups.map((groupKey, idx) => {
    const members = groupNodes.get(groupKey) ?? [];
    const avgHealth = members.length
      ? Math.round(members.reduce((sum, n) => sum + n.healthScore, 0) / members.length)
      : 100;
    const totalLoc = members.reduce((sum, n) => sum + n.loc, 0);
    const topLayer = members[0]?.layer ?? 'module';
    const alias = sanitizeUmlAlias(groupKey, idx);
    aliasMap.set(groupKey, alias);
    return {
      id: groupKey,
      alias,
      name: groupKey,
      stereotype: topLayer,
      group: topLayer,
      healthScore: avgHealth,
      loc: totalLoc,
      members: [`${members.length} archivo(s)`, ...members.slice(0, 4).map((m) => shortEntityName(m.id))],
      originalNodeId: members[0]?.id ?? null,
    };
  });
  return { entities, aliasMap };
}

export function buildMacroComponentModel(graph: ProjectGraph, availableGroups: string[]): UmlModel {
  const groupNodes = new Map<string, GraphNode[]>();
  for (const node of graph.nodes) {
    const key = extractGroupKey(node);
    const list = groupNodes.get(key) ?? [];
    list.push(node);
    groupNodes.set(key, list);
  }

  const topGroups = availableGroups.slice(0, 18);
  const { entities, aliasMap } = buildGroupEntities(topGroups, groupNodes);
  const nodeGroup = new Map(graph.nodes.map((n) => [n.id, extractGroupKey(n)]));
  const relMap = new Map<string, UmlRelation>();

  for (const edge of graph.edges) {
    const fromG = nodeGroup.get(edge.source);
    const toG = nodeGroup.get(edge.target);
    if (!fromG || !toG || fromG === toG) continue;
    const fromAlias = aliasMap.get(fromG);
    const toAlias = aliasMap.get(toG);
    if (!fromAlias || !toAlias) continue;

    const key = `${fromG}->${toG}`;
    const existing = relMap.get(key);
    if (existing) {
      existing.weight += 1;
      existing.label = `${existing.weight} refs`;
      existing.isCircular = existing.isCircular || Boolean(edge.isCircular);
    } else {
      relMap.set(key, {
        fromAlias,
        toAlias,
        fromId: fromG,
        toId: toG,
        label: '1 ref',
        isCircular: Boolean(edge.isCircular),
        isLayerInversion: false,
        weight: 1,
      });
    }
  }

  return {
    title: `${graph.meta.projectName} — Componentes (Macro)`,
    diagramType: 'component',
    scopeMode: 'macro',
    entities,
    relations: Array.from(relMap.values()),
    sequenceSteps: [],
    availableGroups,
    totalProjectNodes: graph.nodes.length,
  };
}
