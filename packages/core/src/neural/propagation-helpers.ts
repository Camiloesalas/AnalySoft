import type {
  ImpactPropagationResult,
  PropagationEdge,
  PropagationNode,
  SynapseDirection,
  WeightedSynapse,
} from './neural-types';

export interface AdjacencyLists {
  outgoing: Map<string, WeightedSynapse[]>;
  incoming: Map<string, WeightedSynapse[]>;
}

export function buildSynapseAdjacency(synapses: WeightedSynapse[]): AdjacencyLists {
  const outgoing = new Map<string, WeightedSynapse[]>();
  const incoming = new Map<string, WeightedSynapse[]>();

  for (const s of synapses) {
    const outList = outgoing.get(s.source) ?? [];
    outList.push(s);
    outgoing.set(s.source, outList);

    const inList = incoming.get(s.target) ?? [];
    inList.push(s);
    incoming.set(s.target, inList);
  }

  return { outgoing, incoming };
}

export function recordPropagationEdge(
  activeEdgeMap: Map<string, PropagationEdge>,
  synapse: WeightedSynapse,
  branch: 'upstream' | 'downstream',
  hop: number,
  signalStrength: number,
): void {
  const edgeKey = `${synapse.id}:${branch}`;
  const existing = activeEdgeMap.get(edgeKey);
  if (!existing || signalStrength > existing.signalStrength) {
    activeEdgeMap.set(edgeKey, {
      edgeId: synapse.id,
      source: synapse.source,
      target: synapse.target,
      hop,
      signalStrength,
      direction: branch,
    });
  }
}

export function recordPropagationNode(
  nodesById: Map<string, PropagationNode>,
  nodeId: string,
  branch: 'upstream' | 'downstream',
  hop: number,
  signalStrength: number,
): void {
  const existing = nodesById.get(nodeId);
  if (!existing || signalStrength > existing.signalStrength) {
    nodesById.set(nodeId, {
      nodeId,
      hop: existing ? Math.min(existing.hop, hop) : hop,
      signalStrength,
      direction: branch,
    });
  }
}

export function summarizePropagation(
  originId: string,
  direction: SynapseDirection,
  nodesById: Map<string, PropagationNode>,
  activeEdgeMap: Map<string, PropagationEdge>,
): ImpactPropagationResult {
  let maxHop = 0;
  let upstreamCount = 0;
  let downstreamCount = 0;

  for (const pNode of nodesById.values()) {
    maxHop = Math.max(maxHop, pNode.hop);
    if (pNode.direction === 'upstream') upstreamCount++;
    if (pNode.direction === 'downstream') downstreamCount++;
  }

  return {
    originId,
    direction,
    nodesById,
    activeEdges: Array.from(activeEdgeMap.values()),
    maxHop,
    upstreamCount,
    downstreamCount,
  };
}
