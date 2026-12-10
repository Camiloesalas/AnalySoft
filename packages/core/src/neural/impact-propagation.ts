import type {
  ImpactPropagationResult,
  NeuronNode,
  PropagationEdge,
  PropagationNode,
  SynapseDirection,
  WeightedSynapse,
} from './neural-types';
import {
  buildSynapseAdjacency,
  recordPropagationEdge,
  recordPropagationNode,
  summarizePropagation,
} from './propagation-helpers';

export interface PropagationOptions {
  direction?: SynapseDirection;
  maxHops?: number;
  decay?: number;
  minSignal?: number;
}

interface QueueItem {
  nodeId: string;
  hop: number;
  signalStrength: number;
  branch: 'upstream' | 'downstream';
}

function seedQueue(originId: string, direction: SynapseDirection): {
  queue: QueueItem[];
  bestBranchSignal: Map<string, number>;
} {
  const queue: QueueItem[] = [];
  const bestBranchSignal = new Map<string, number>();
  const branches: Array<'upstream' | 'downstream'> =
    direction === 'both' ? ['downstream', 'upstream'] : [direction];

  for (const branch of branches) {
    bestBranchSignal.set(`${originId}:${branch}`, 1.0);
    queue.push({ nodeId: originId, hop: 0, signalStrength: 1.0, branch });
  }
  return { queue, bestBranchSignal };
}

/**
 * Computes cycle-safe, attenuated blast-radius propagation from `originId`
 * along upstream callers, downstream dependencies, or both.
 */
export function propagateImpact(
  originId: string,
  neurons: NeuronNode[],
  synapses: WeightedSynapse[],
  options: PropagationOptions = {},
): ImpactPropagationResult {
  const direction: SynapseDirection = options.direction ?? 'both';
  const maxHops = options.maxHops ?? 6;
  const decay = options.decay ?? 0.78;
  const minSignal = options.minSignal ?? 0.08;

  const nodesById = new Map<string, PropagationNode>();
  const activeEdgeMap = new Map<string, PropagationEdge>();
  if (!neurons.some((n) => n.node.id === originId)) {
    return summarizePropagation(originId, direction, nodesById, activeEdgeMap);
  }

  nodesById.set(originId, { nodeId: originId, hop: 0, signalStrength: 1.0, direction: 'origin' });
  const { outgoing, incoming } = buildSynapseAdjacency(synapses);
  const { queue, bestBranchSignal } = seedQueue(originId, direction);

  let head = 0;
  while (head < queue.length) {
    const current = queue[head++];
    if (current.hop >= maxHops) continue;

    const candidates =
      (current.branch === 'downstream' ? outgoing : incoming).get(current.nodeId) ?? [];

    for (const synapse of candidates) {
      const nextId = current.branch === 'downstream' ? synapse.target : synapse.source;
      const nextSignal =
        current.signalStrength * decay * (0.55 + 0.45 * synapse.normalizedWeight);
      if (nextId === originId || nextId === current.nodeId || nextSignal < minSignal) continue;

      const nextHop = current.hop + 1;
      recordPropagationEdge(activeEdgeMap, synapse, current.branch, nextHop, nextSignal);

      const branchKey = `${nextId}:${current.branch}`;
      if (nextSignal > (bestBranchSignal.get(branchKey) ?? 0) + 0.02) {
        bestBranchSignal.set(branchKey, nextSignal);
        queue.push({ nodeId: nextId, hop: nextHop, signalStrength: nextSignal, branch: current.branch });
      }

      recordPropagationNode(nodesById, nextId, current.branch, nextHop, nextSignal);
    }
  }

  return summarizePropagation(originId, direction, nodesById, activeEdgeMap);
}
