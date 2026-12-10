import type { UmlEntity, UmlRelation, UmlSequenceStep } from './uml-types';

const ENTRY_ROLES = new Set(['controller', 'page', 'bootstrap']);

function pickEntryEntity(
  entities: UmlEntity[],
  outMap: Map<string, UmlRelation[]>,
  focusNodeId?: string | null,
): UmlEntity {
  const byFocus = focusNodeId ? entities.find((e) => e.id === focusNodeId) : undefined;
  if (byFocus) return byFocus;
  const entryWithEdges = entities.find(
    (e) => ENTRY_ROLES.has(e.stereotype) && (outMap.get(e.alias)?.length ?? 0) > 0,
  );
  if (entryWithEdges) return entryWithEdges;
  return entities.find((e) => (outMap.get(e.alias)?.length ?? 0) > 0) ?? entities[0];
}

export function buildSequenceSteps(
  entities: UmlEntity[],
  relations: UmlRelation[],
  focusNodeId?: string | null,
): UmlSequenceStep[] {
  if (entities.length === 0) return [];

  const outMap = new Map<string, UmlRelation[]>();
  for (const rel of relations) {
    const list = outMap.get(rel.fromAlias) ?? [];
    list.push(rel);
    outMap.set(rel.fromAlias, list);
  }

  const startEntity = pickEntryEntity(entities, outMap, focusNodeId);

  const steps: UmlSequenceStep[] = [];
  const visitedEdges = new Set<string>();
  const visitedNodes = new Set<string>([startEntity.alias]);
  const queue: string[] = [startEntity.alias];

  while (queue.length > 0 && steps.length < 16) {
    const current = queue.shift()!;
    for (const rel of outMap.get(current) ?? []) {
      const edgeKey = `${rel.fromAlias}->${rel.toAlias}`;
      if (visitedEdges.has(edgeKey) || steps.length >= 16) continue;
      visitedEdges.add(edgeKey);
      steps.push({
        order: steps.length + 1,
        fromAlias: rel.fromAlias,
        toAlias: rel.toAlias,
        label: rel.label || 'uses',
        isCircular: rel.isCircular,
      });
      if (!visitedNodes.has(rel.toAlias)) {
        visitedNodes.add(rel.toAlias);
        queue.push(rel.toAlias);
      }
    }
  }

  return steps;
}

