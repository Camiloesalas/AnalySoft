import type { GraphNode } from '@analysoft/types';
import type { HealthTier } from '../health-scorer';
import type { NeuralLayerKey, NeuronNode, WeightedSynapse } from './neural-types';
import { arrayMax, buildPageRankGraph, runWeightedPageRank } from './pagerank';

export interface ActivationOptions {
  damping?: number;
  iterations?: number;
  tolerance?: number;
}

export interface NodeActivationStats {
  activation: number;
  rawCentrality: number;
  synapticInWeight: number;
  synapticOutWeight: number;
}

const MIN_ACTIVATION = 0.08;
const MIN_RADIUS = 10;
const MAX_RADIUS = 28;

const VALID_LAYERS = new Set<NeuralLayerKey>([
  'presentation',
  'application',
  'domain',
  'infrastructure',
  'unclassified',
]);

function resolveHealthTier(score: number): HealthTier {
  if (score >= 80) return 'green';
  if (score >= 50) return 'yellow';
  return 'red';
}

function resolveLayerKey(layer: GraphNode['layer']): NeuralLayerKey {
  return layer && VALID_LAYERS.has(layer as NeuralLayerKey)
    ? (layer as NeuralLayerKey)
    : 'unclassified';
}

function computeNeuronRadius(activation: number, loc: number): number {
  const locBoost = Math.min(6, Math.sqrt(Math.max(0, loc)) * 0.25);
  return Math.min(MAX_RADIUS, Math.max(MIN_RADIUS, MIN_RADIUS + activation * 12 + locBoost));
}

/**
 * Computes weighted directed PageRank blended with normalized synaptic degree
 * so both high-fanIn hubs and high-fanOut entry points remain prominent.
 */
export function computeNeuronActivations(
  nodes: GraphNode[],
  synapses: WeightedSynapse[],
  options: ActivationOptions = {},
): Map<string, NodeActivationStats> {
  const n = nodes.length;
  const result = new Map<string, NodeActivationStats>();
  if (n === 0) return result;

  const graph = buildPageRankGraph(
    nodes.map((node) => node.id),
    synapses,
  );
  const ranks = runWeightedPageRank(
    graph,
    options.damping ?? 0.85,
    options.iterations ?? 30,
    options.tolerance ?? 1e-5,
  );

  const maxRank = arrayMax(ranks);
  const degrees = nodes.map((_, i) => graph.inWeight[i] + graph.outWeight[i]);
  const maxDegree = arrayMax(degrees);
  const rawScores = nodes.map((_, i) => 0.7 * (ranks[i] / maxRank) + 0.3 * (degrees[i] / maxDegree));

  const maxRaw = arrayMax(rawScores);
  const minRaw = rawScores.reduce((acc, s) => Math.min(acc, s), Infinity);
  const rawSpan = maxRaw - minRaw;

  nodes.forEach((node, i) => {
    const activation =
      n === 1
        ? 1.0
        : rawSpan <= 1e-9
          ? 0.6
          : MIN_ACTIVATION + ((rawScores[i] - minRaw) / rawSpan) * (1.0 - MIN_ACTIVATION);

    result.set(node.id, {
      activation,
      rawCentrality: ranks[i],
      synapticInWeight: graph.inWeight[i],
      synapticOutWeight: graph.outWeight[i],
    });
  });

  return result;
}

/**
 * Enriches `GraphNode[]` with synaptic activation, radius, layerKey, and health tier.
 */
export function buildNeuronNodes(
  nodes: GraphNode[],
  synapses: WeightedSynapse[],
  options: ActivationOptions = {},
): NeuronNode[] {
  const activations = computeNeuronActivations(nodes, synapses, options);
  return nodes.map((node) => {
    const stats = activations.get(node.id)!;
    return {
      node,
      activation: stats.activation,
      rawCentrality: stats.rawCentrality,
      synapticInWeight: stats.synapticInWeight,
      synapticOutWeight: stats.synapticOutWeight,
      radius: computeNeuronRadius(stats.activation, node.loc),
      layerKey: resolveLayerKey(node.layer),
      tier: resolveHealthTier(node.healthScore),
    };
  });
}
