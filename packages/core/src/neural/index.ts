export type {
  ImpactPropagationResult,
  LayoutBounds,
  NeuralGraphModel,
  NeuralLayerKey,
  NeuralLayoutMode,
  NeuralLayoutOptions,
  NeuronNode,
  NeuronPosition,
  PropagationEdge,
  PropagationNode,
  SynapseDirection,
  WeightedSynapse,
} from './neural-types';

export { buildWeightedSynapses, computeSynapseWeight } from './synaptic-weights';
export { buildNeuronNodes, computeNeuronActivations } from './neuron-centrality';
export type { ActivationOptions, NodeActivationStats } from './neuron-centrality';
export { propagateImpact } from './impact-propagation';
export type { PropagationOptions } from './impact-propagation';
export {
  buildNeuralGraphModel,
  computeLayeredPositions,
  computeNeuralLayout,
  computeOrganicPositions,
} from './neural-layout';

