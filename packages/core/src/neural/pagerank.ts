import type { WeightedSynapse } from './neural-types';

export interface PageRankGraph {
  nodeCount: number;
  inWeight: Float64Array;
  outWeight: Float64Array;
  outgoing: Array<Array<{ targetIdx: number; weight: number }>>;
}

export function buildPageRankGraph(
  nodeIds: string[],
  synapses: WeightedSynapse[],
): PageRankGraph {
  const nodeCount = nodeIds.length;
  const indexById = new Map<string, number>(nodeIds.map((id, idx) => [id, idx]));
  const inWeight = new Float64Array(nodeCount);
  const outWeight = new Float64Array(nodeCount);
  const outgoing: Array<Array<{ targetIdx: number; weight: number }>> = Array.from(
    { length: nodeCount },
    () => [],
  );

  for (const s of synapses) {
    const srcIdx = indexById.get(s.source);
    const tgtIdx = indexById.get(s.target);
    if (srcIdx === undefined || tgtIdx === undefined) continue;
    outgoing[srcIdx].push({ targetIdx: tgtIdx, weight: s.normalizedWeight });
    outWeight[srcIdx] += s.normalizedWeight;
    inWeight[tgtIdx] += s.normalizedWeight;
  }

  return { nodeCount, inWeight, outWeight, outgoing };
}

export function runWeightedPageRank(
  graph: PageRankGraph,
  damping: number,
  iterations: number,
  tolerance: number,
): Float64Array {
  const { nodeCount: n, outWeight, outgoing } = graph;
  let ranks = new Float64Array(n).fill(1 / n);

  for (let iter = 0; iter < iterations; iter++) {
    const next = new Float64Array(n).fill((1 - damping) / n);
    let sinkMass = 0;

    for (let i = 0; i < n; i++) {
      if (outWeight[i] <= 0) {
        sinkMass += ranks[i];
        continue;
      }
      const share = (damping * ranks[i]) / outWeight[i];
      for (const edge of outgoing[i]) {
        next[edge.targetIdx] += share * edge.weight;
      }
    }

    const sinkShare = (damping * sinkMass) / n;
    let delta = 0;
    for (let i = 0; i < n; i++) {
      next[i] += sinkShare;
      delta += Math.abs(next[i] - ranks[i]);
    }
    ranks = next;
    if (delta < tolerance) break;
  }

  return ranks;
}

export function arrayMax(values: ArrayLike<number>, floor = 1e-9): number {
  let max = floor;
  for (let i = 0; i < values.length; i++) {
    if (values[i] > max) max = values[i];
  }
  return max;
}

