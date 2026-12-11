import type { ProjectGraph } from '@analysoft/types';
import type {
  LayoutBounds,
  NeuralGraphModel,
  NeuralLayerKey,
  NeuralLayoutMode,
  NeuralLayoutOptions,
  NeuronNode,
  NeuronPosition,
  WeightedSynapse,
} from './neural-types';
import { computeJourneyPositions, orderColumnsByBarycenter } from './neural-journey-layout';
import { computeOrganicPositionsFromSeed } from './neural-organic-layout';
import { buildNeuronNodes } from './neuron-centrality';
import { buildWeightedSynapses } from './synaptic-weights';

export { computeJourneyPositions, orderColumnsByBarycenter } from './neural-journey-layout';

const LAYER_SEQUENCE: NeuralLayerKey[] = [
  'presentation',
  'application',
  'domain',
  'infrastructure',
  'unclassified',
];

const DEFAULT_COLUMN_GAP = 280;
const DEFAULT_ROW_GAP = 76;
const DEFAULT_SUB_COLUMN_GAP = 110;
const DEFAULT_MAX_PER_SUB_COLUMN = 12;

function computeBounds(positions: Map<string, NeuronPosition>): LayoutBounds {
  if (positions.size === 0) return { minX: 0, maxX: 0, minY: 0, maxY: 0 };

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const pos of positions.values()) {
    minX = Math.min(minX, pos.x);
    maxX = Math.max(maxX, pos.x);
    minY = Math.min(minY, pos.y);
    maxY = Math.max(maxY, pos.y);
  }

  return { minX, maxX, minY, maxY };
}

function compareNeurons(a: NeuronNode, b: NeuronNode): number {
  const scopeCmp = (a.node.packageScope ?? '').localeCompare(b.node.packageScope ?? '');
  if (scopeCmp !== 0) return scopeCmp;
  if (b.activation !== a.activation) return b.activation - a.activation;
  return a.node.id.localeCompare(b.node.id);
}

/**
 * Places non-empty layers into ordered neural columns left-to-right,
 * aligning connected neurons via barycenter ordering to minimize wire crossings.
 */
export function computeLayeredPositions(
  neurons: NeuronNode[],
  options: NeuralLayoutOptions = {},
  synapses: WeightedSynapse[] = [],
): Map<string, NeuronPosition> {
  const positions = new Map<string, NeuronPosition>();
  if (neurons.length === 0) return positions;

  const columnGap = options.columnGap ?? DEFAULT_COLUMN_GAP;
  const rowGap = options.rowGap ?? DEFAULT_ROW_GAP;
  const subColumnGap = options.subColumnGap ?? DEFAULT_SUB_COLUMN_GAP;
  const maxPerSubCol = Math.max(1, options.maxPerSubColumn ?? DEFAULT_MAX_PER_SUB_COLUMN);

  const grouped = new Map<NeuralLayerKey, NeuronNode[]>(LAYER_SEQUENCE.map((k) => [k, []]));
  for (const neuron of neurons) {
    const bucket = grouped.get(neuron.layerKey) ?? grouped.get('unclassified')!;
    bucket.push(neuron);
  }

  const activeLayers = LAYER_SEQUENCE.filter((key) => grouped.get(key)!.length > 0);
  const initialColumns = activeLayers.map((key) => [...grouped.get(key)!].sort(compareNeurons));
  const orderedColumns =
    synapses.length > 0 ? orderColumnsByBarycenter(initialColumns, synapses, 3) : initialColumns;

  let cursorX = 0;

  activeLayers.forEach((layerKey, colIdx) => {
    const items = orderedColumns[colIdx];
    const subColCount = Math.ceil(items.length / maxPerSubCol);

    for (let subCol = 0; subCol < subColCount; subCol++) {
      const slice = items.slice(subCol * maxPerSubCol, (subCol + 1) * maxPerSubCol);
      const totalHeight = (slice.length - 1) * rowGap;
      const staggerY = subCol % 2 === 1 ? rowGap * 0.25 : 0;

      slice.forEach((neuron, rowIdx) => {
        positions.set(neuron.node.id, {
          nodeId: neuron.node.id,
          x: cursorX + subCol * subColumnGap,
          y: -totalHeight / 2 + rowIdx * rowGap + staggerY,
          layerKey,
          columnIndex: colIdx,
        });
      });
    }

    cursorX += (subColCount - 1) * subColumnGap + columnGap;
  });

  const bounds = computeBounds(positions);
  const centerX = (bounds.minX + bounds.maxX) / 2;
  for (const [id, pos] of positions.entries()) {
    positions.set(id, { ...pos, x: pos.x - centerX });
  }

  return positions;
}

export function computeOrganicPositions(
  neurons: NeuronNode[],
  synapses: WeightedSynapse[],
  options: NeuralLayoutOptions = {},
): Map<string, NeuronPosition> {
  return computeOrganicPositionsFromSeed(
    neurons,
    synapses,
    computeLayeredPositions(neurons, options, synapses),
  );
}

export function computeNeuralLayout(
  neurons: NeuronNode[],
  synapses: WeightedSynapse[],
  mode: NeuralLayoutMode,
  options: NeuralLayoutOptions = {},
): { positions: Map<string, NeuronPosition>; bounds: LayoutBounds } {
  const positions =
    mode === 'organic'
      ? computeOrganicPositions(neurons, synapses, options)
      : mode === 'journey'
        ? computeJourneyPositions(neurons, synapses, options)
        : computeLayeredPositions(neurons, options, synapses);
  return { positions, bounds: computeBounds(positions) };
}

export function buildNeuralGraphModel(
  graph: ProjectGraph,
  options: { layoutMode?: NeuralLayoutMode; focusNodeId?: string | null } = {},
): NeuralGraphModel {
  const synapses = buildWeightedSynapses(graph.nodes, graph.edges);
  const neurons = buildNeuronNodes(graph.nodes, synapses);
  const neuronMap = new Map<string, NeuronNode>(neurons.map((n) => [n.node.id, n]));
  const { positions, bounds } = computeNeuralLayout(
    neurons,
    synapses,
    options.layoutMode ?? 'layered',
    { focusNodeId: options.focusNodeId ?? null },
  );

  return { neurons, neuronMap, synapses, positions, bounds };
}
