import type { GraphEdge } from '@analysoft/types';

export function isLayerInversion(sourceLayer: string | null, targetLayer: string | null): boolean {
  if (sourceLayer !== 'domain' || !targetLayer) return false;
  return targetLayer === 'infrastructure' || targetLayer === 'presentation';
}

/**
 * Counts how many downstream files are reachable from changes to `startId` (up to depth 3).
 */
export function computeBlastRadius(startId: string, edges: GraphEdge[], maxDepth = 3): number {
  const reverseAdj = new Map<string, string[]>();
  for (const edge of edges) {
    const list = reverseAdj.get(edge.target) ?? [];
    list.push(edge.source);
    reverseAdj.set(edge.target, list);
  }

  const visited = new Set<string>([startId]);
  let frontier: string[] = [startId];

  for (let depth = 0; depth < maxDepth && frontier.length > 0; depth++) {
    const next: string[] = [];
    for (const current of frontier) {
      const deps = reverseAdj.get(current) ?? [];
      for (const dep of deps) {
        if (!visited.has(dep)) {
          visited.add(dep);
          next.push(dep);
        }
      }
    }
    frontier = next;
  }

  return visited.size - 1;
}

