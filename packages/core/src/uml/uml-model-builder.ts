import type { GraphEdge, ProjectGraph } from '@analysoft/types';
import { isLayerInversion } from '../advisor/blast-radius';
import type { UmlEntity, UmlModel, UmlOptions, UmlRelation } from './uml-types';
import { buildMacroComponentModel } from './uml-macro-builder';
import {
  extractGroupKey,
  listAvailableGroups,
  sanitizeUmlAlias,
  shortEntityName,
} from './uml-naming';
import { selectScopedSubgraph } from './uml-scope';
import { buildSequenceSteps } from './uml-sequence-builder';

function buildDetailedModel(
  graph: ProjectGraph,
  options: UmlOptions,
  availableGroups: string[],
): UmlModel {
  const { nodes, edges } = selectScopedSubgraph(graph, options);
  const aliasMap = new Map<string, string>();
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  const entities: UmlEntity[] = nodes.map((node, idx) => {
    const alias = sanitizeUmlAlias(shortEntityName(node.id), idx);
    aliasMap.set(node.id, alias);
    return {
      id: node.id,
      alias,
      name: shortEntityName(node.id),
      stereotype: node.frameworkRole ?? node.layer ?? node.language,
      group: extractGroupKey(node),
      healthScore: node.healthScore,
      loc: node.loc,
      members: node.exports.slice(0, 7),
      originalNodeId: node.id,
    };
  });

  const relations: UmlRelation[] = edges.map((edge: GraphEdge) => {
    const src = nodeMap.get(edge.source);
    const tgt = nodeMap.get(edge.target);
    const symbols = edge.importedSymbols?.slice(0, 2).join(', ') ?? '';
    return {
      fromAlias: aliasMap.get(edge.source)!,
      toAlias: aliasMap.get(edge.target)!,
      fromId: edge.source,
      toId: edge.target,
      label: symbols || edge.type,
      isCircular: Boolean(edge.isCircular),
      isLayerInversion: Boolean(src && tgt && isLayerInversion(src.layer, tgt.layer)),
      weight: 1,
    };
  });

  const sequenceSteps =
    options.diagramType === 'sequence'
      ? buildSequenceSteps(entities, relations, options.focusNodeId)
      : [];

  return {
    title: `${graph.meta.projectName} — UML (${options.diagramType})`,
    diagramType: options.diagramType,
    scopeMode: options.scopeMode,
    entities,
    relations,
    sequenceSteps,
    availableGroups,
    totalProjectNodes: graph.nodes.length,
  };
}

export function buildUmlModel(graph: ProjectGraph, options: UmlOptions): UmlModel {
  const availableGroups = listAvailableGroups(graph.nodes);
  if (options.diagramType === 'component' && options.scopeMode === 'macro') {
    return buildMacroComponentModel(graph, availableGroups);
  }
  return buildDetailedModel(graph, options, availableGroups);
}
