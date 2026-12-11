import type { GraphEdge, GraphNode } from '@analysoft/types';
import type { HealthTier } from '../health-scorer';

export type SynapseDirection = 'upstream' | 'downstream' | 'both';

export type NeuralLayoutMode = 'layered' | 'organic' | 'journey';

export type NeuralLayerKey =
  | 'presentation'
  | 'application'
  | 'domain'
  | 'infrastructure'
  | 'unclassified';

export interface WeightedSynapse {
  id: string;
  source: string;
  target: string;
  type: GraphEdge['type'];
  importedSymbolsCount: number;
  isCircular: boolean;
  isCrossLayer: boolean;
  layerDelta: number;
  weight: number;
  normalizedWeight: number;
}

export interface NeuronNode {
  node: GraphNode;
  activation: number;
  rawCentrality: number;
  synapticInWeight: number;
  synapticOutWeight: number;
  radius: number;
  layerKey: NeuralLayerKey;
  tier: HealthTier;
}

export interface PropagationNode {
  nodeId: string;
  hop: number;
  signalStrength: number;
  direction: 'origin' | 'upstream' | 'downstream';
}

export interface PropagationEdge {
  edgeId: string;
  source: string;
  target: string;
  hop: number;
  signalStrength: number;
  direction: 'upstream' | 'downstream';
}

export interface ImpactPropagationResult {
  originId: string;
  direction: SynapseDirection;
  nodesById: Map<string, PropagationNode>;
  activeEdges: PropagationEdge[];
  maxHop: number;
  upstreamCount: number;
  downstreamCount: number;
}

export interface NeuronPosition {
  nodeId: string;
  x: number;
  y: number;
  layerKey: NeuralLayerKey;
  columnIndex: number;
}

export interface LayoutBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface NeuralGraphModel {
  neurons: NeuronNode[];
  neuronMap: Map<string, NeuronNode>;
  synapses: WeightedSynapse[];
  positions: Map<string, NeuronPosition>;
  bounds: LayoutBounds;
}

export interface NeuralLayoutOptions {
  columnGap?: number;
  rowGap?: number;
  subColumnGap?: number;
  maxPerSubColumn?: number;
  focusNodeId?: string | null;
}

