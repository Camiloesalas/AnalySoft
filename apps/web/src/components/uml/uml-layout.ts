import dagre from 'dagre';
import type { UmlEntity, UmlModel, UmlRelation } from '@analysoft/core';

export interface PositionedUmlBox {
  entity: UmlEntity;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PositionedUmlEdge {
  relation: UmlRelation;
  points: Array<{ x: number; y: number }>;
}

export interface UmlStructuralLayout {
  width: number;
  height: number;
  boxes: PositionedUmlBox[];
  edges: PositionedUmlEdge[];
}

function computeBoxSize(entity: UmlEntity, isClass: boolean): { width: number; height: number } {
  const longestText = Math.max(
    entity.name.length,
    entity.stereotype.length + 4,
    ...entity.members.map((m) => m.length + 2),
  );
  const width = Math.min(280, Math.max(175, longestText * 7.2 + 32));
  const memberRows = isClass ? Math.max(1, entity.members.length) : Math.min(3, entity.members.length);
  const height = isClass ? 68 + memberRows * 16 : 56 + memberRows * 14;
  return { width, height };
}

/**
 * Computes deterministic Dagre coordinates for UML class/component boxes and edges.
 */
export function computeStructuralUmlLayout(model: UmlModel): UmlStructuralLayout {
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: 'LR', nodesep: 34, ranksep: 72, marginx: 32, marginy: 32 });
  g.setDefaultEdgeLabel(() => ({}));

  const isClass = model.diagramType === 'class';
  const entityByAlias = new Map<string, UmlEntity>();

  for (const entity of model.entities) {
    entityByAlias.set(entity.alias, entity);
    const { width, height } = computeBoxSize(entity, isClass);
    g.setNode(entity.alias, { width, height });
  }

  for (const rel of model.relations) {
    if (entityByAlias.has(rel.fromAlias) && entityByAlias.has(rel.toAlias)) {
      g.setEdge(rel.fromAlias, rel.toAlias, { relation: rel });
    }
  }

  dagre.layout(g);

  const boxes: PositionedUmlBox[] = model.entities.map((entity) => {
    const pos = g.node(entity.alias);
    return {
      entity,
      x: pos.x - pos.width / 2,
      y: pos.y - pos.height / 2,
      width: pos.width,
      height: pos.height,
    };
  });

  const edges: PositionedUmlEdge[] = model.relations
    .filter((rel) => entityByAlias.has(rel.fromAlias) && entityByAlias.has(rel.toAlias))
    .map((rel) => {
      const edgeLayout = g.edge(rel.fromAlias, rel.toAlias);
      return {
        relation: rel,
        points: edgeLayout?.points ?? [],
      };
    });

  const graphMeta = g.graph();
  return {
    width: Math.max(640, (graphMeta?.width ?? 640) + 40),
    height: Math.max(420, (graphMeta?.height ?? 420) + 40),
    boxes,
    edges,
  };
}

