import type { ArchitectureLayer, GraphEdge, GraphNode } from '@analysoft/types';
import type { WeightedSynapse } from './neural-types';

const EDGE_TYPE_BASE_WEIGHT: Record<GraphEdge['type'], number> = {
  import: 1.0,
  require: 0.9,
  'dynamic-import': 0.65,
  'type-import': 0.35,
};

const LAYER_ORDER: Record<Exclude<ArchitectureLayer, null>, number> = {
  presentation: 0,
  application: 1,
  domain: 2,
  infrastructure: 3,
};

const SYMBOL_BONUS_PER_IMPORT = 0.25;
const SYMBOL_BONUS_CAP = 1.5;
const CIRCULAR_MULTIPLIER = 1.5;
const CROSS_LAYER_DOWNWARD_BONUS = 0.25;
const CROSS_LAYER_INVERTED_PENALTY = 0.55;
const MIN_NORMALIZED_WEIGHT = 0.15;
const UNIFORM_NORMALIZED_WEIGHT = 0.6;

function computeLayerDelta(sourceLayer: ArchitectureLayer, targetLayer: ArchitectureLayer): number {
  const srcOrder = sourceLayer ? LAYER_ORDER[sourceLayer] : undefined;
  const tgtOrder = targetLayer ? LAYER_ORDER[targetLayer] : undefined;
  return srcOrder !== undefined && tgtOrder !== undefined ? tgtOrder - srcOrder : 0;
}

function resolveLayerBonus(layerDelta: number): number {
  if (layerDelta > 0) return CROSS_LAYER_DOWNWARD_BONUS;
  if (layerDelta < 0) return CROSS_LAYER_INVERTED_PENALTY;
  return 0;
}

/**
 * Computes the raw synaptic weight between two connected nodes.
 * Works gracefully even when `importedSymbols` is empty.
 */
export function computeSynapseWeight(
  edge: GraphEdge,
  source: GraphNode,
  target: GraphNode,
): Omit<WeightedSynapse, 'normalizedWeight'> {
  const baseWeight = EDGE_TYPE_BASE_WEIGHT[edge.type];
  const symbolCount = edge.importedSymbols.length;
  const symbolBonus = Math.min(SYMBOL_BONUS_CAP, symbolCount * SYMBOL_BONUS_PER_IMPORT);

  const fanInBoost = Math.min(1.0, Math.log1p(Math.max(0, target.metrics.fanIn)) / Math.log1p(20));
  const combinedComplexity =
    Math.max(0, source.metrics.cyclomaticComplexity) +
    Math.max(0, target.metrics.cyclomaticComplexity);
  const complexityBoost = Math.min(1.0, combinedComplexity / 40);
  const fragilityBoost =
    (Math.max(0, 100 - source.healthScore) + Math.max(0, 100 - target.healthScore)) / 200;

  const layerDelta = computeLayerDelta(source.layer, target.layer);
  const subtotal =
    baseWeight +
    symbolBonus +
    fanInBoost +
    complexityBoost +
    fragilityBoost +
    resolveLayerBonus(layerDelta);
  const weight = edge.isCircular ? subtotal * CIRCULAR_MULTIPLIER : subtotal;

  return {
    id: `${edge.source}->${edge.target}`,
    source: edge.source,
    target: edge.target,
    type: edge.type,
    importedSymbolsCount: symbolCount,
    isCircular: edge.isCircular,
    isCrossLayer: layerDelta !== 0,
    layerDelta,
    weight,
  };
}

/**
 * Filters dangling edges, computes raw synaptic weights, and min-max normalizes
 * `normalizedWeight` into [0.15, 1.0].
 */
export function buildWeightedSynapses(
  nodes: GraphNode[],
  edges: GraphEdge[],
): WeightedSynapse[] {
  const nodeMap = new Map<string, GraphNode>(nodes.map((node) => [node.id, node]));
  const rawSynapses: Omit<WeightedSynapse, 'normalizedWeight'>[] = [];

  for (const edge of edges) {
    const sourceNode = nodeMap.get(edge.source);
    const targetNode = nodeMap.get(edge.target);
    if (!sourceNode || !targetNode) {
      continue;
    }
    rawSynapses.push(computeSynapseWeight(edge, sourceNode, targetNode));
  }

  if (rawSynapses.length === 0) {
    return [];
  }

  let minWeight = Infinity;
  let maxWeight = -Infinity;
  for (const s of rawSynapses) {
    minWeight = Math.min(minWeight, s.weight);
    maxWeight = Math.max(maxWeight, s.weight);
  }

  const span = maxWeight - minWeight;
  return rawSynapses.map((synapse) => ({
    ...synapse,
    normalizedWeight:
      span <= 1e-9
        ? UNIFORM_NORMALIZED_WEIGHT
        : MIN_NORMALIZED_WEIGHT +
          ((synapse.weight - minWeight) / span) * (1.0 - MIN_NORMALIZED_WEIGHT),
  }));
}

