import type {
  NeuralLayoutOptions,
  NeuronNode,
  NeuronPosition,
  WeightedSynapse,
} from './neural-types';

const JOURNEY_COL_GAP = 270;
const JOURNEY_ROW_GAP = 72;
const JOURNEY_SUB_COL_GAP = 128;
const JOURNEY_MAX_PER_COL = 10;

function buildAdjacency(synapses: WeightedSynapse[]): {
  outgoing: Map<string, string[]>;
  incoming: Map<string, string[]>;
  all: Map<string, string[]>;
} {
  const outgoing = new Map<string, string[]>();
  const incoming = new Map<string, string[]>();
  const all = new Map<string, string[]>();

  const push = (map: Map<string, string[]>, k: string, v: string) => {
    const list = map.get(k);
    if (list) list.push(v);
    else map.set(k, [v]);
  };

  for (const s of synapses) {
    if (s.source === s.target) continue;
    push(outgoing, s.source, s.target);
    push(incoming, s.target, s.source);
    push(all, s.source, s.target);
    push(all, s.target, s.source);
  }

  return { outgoing, incoming, all };
}

/**
 * Sugiyama-style barycenter sweeps across ordered columns to align connected
 * neurons horizontally and drastically reduce edge crossings.
 */
export function orderColumnsByBarycenter(
  columns: NeuronNode[][],
  synapses: WeightedSynapse[],
  passes = 3,
): NeuronNode[][] {
  if (columns.length <= 1 || synapses.length === 0) {
    return columns.map((col) => [...col]);
  }

  const { all } = buildAdjacency(synapses);
  const result = columns.map((col) => [...col]);

  const sortByNeighborColumn = (targetColIdx: number, refColIdx: number) => {
    const refOrder = new Map<string, number>();
    const refCol = result[refColIdx];
    const refLen = Math.max(1, refCol.length - 1);
    refCol.forEach((n, idx) => refOrder.set(n.node.id, idx / refLen));

    const targetCol = result[targetColIdx];
    const targetLen = Math.max(1, targetCol.length - 1);
    const scored = targetCol.map((neuron, idx) => {
      const neighbors = all.get(neuron.node.id) ?? [];
      let sum = 0;
      let count = 0;
      for (const nb of neighbors) {
        const pos = refOrder.get(nb);
        if (pos !== undefined) {
          sum += pos;
          count++;
        }
      }
      const barycenter = count > 0 ? sum / count : idx / targetLen;
      return { neuron, barycenter, fallbackIdx: idx };
    });

    scored.sort((a, b) => a.barycenter - b.barycenter || a.fallbackIdx - b.fallbackIdx);
    result[targetColIdx] = scored.map((s) => s.neuron);
  };

  for (let pass = 0; pass < passes; pass++) {
    for (let c = 1; c < result.length; c++) {
      sortByNeighborColumn(c, c - 1);
    }
    for (let c = result.length - 2; c >= 0; c--) {
      sortByNeighborColumn(c, c + 1);
    }
  }

  return result;
}

function placeColumnItems(
  items: NeuronNode[],
  centerX: number,
  columnIndex: number,
  rowGap: number,
  subColGap: number,
  maxPerCol: number,
  direction: -1 | 1,
  positions: Map<string, NeuronPosition>,
): number {
  let maxAbsY = 0;
  const subCols = Math.max(1, Math.ceil(items.length / maxPerCol));

  for (let sub = 0; sub < subCols; sub++) {
    const slice = items.slice(sub * maxPerCol, (sub + 1) * maxPerCol);
    const totalHeight = (slice.length - 1) * rowGap;
    const x = centerX + sub * subColGap * direction;

    slice.forEach((neuron, rowIdx) => {
      const y = -totalHeight / 2 + rowIdx * rowGap;
      maxAbsY = Math.max(maxAbsY, Math.abs(y));
      positions.set(neuron.node.id, {
        nodeId: neuron.node.id,
        x,
        y,
        layerKey: neuron.layerKey,
        columnIndex,
      });
    });
  }

  return maxAbsY;
}

function bfsDistances(
  startId: string,
  adjacency: Map<string, string[]>,
  maxDepth = 2,
): Map<string, number> {
  const dist = new Map<string, number>();
  const queue: Array<{ id: string; depth: number }> = [{ id: startId, depth: 0 }];
  const visited = new Set<string>([startId]);

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.depth >= maxDepth) continue;
    for (const next of adjacency.get(cur.id) ?? []) {
      if (visited.has(next)) continue;
      visited.add(next);
      dist.set(next, cur.depth + 1);
      queue.push({ id: next, depth: cur.depth + 1 });
    }
  }

  return dist;
}

function computeFocusedJourneyPositions(
  focusId: string,
  neurons: NeuronNode[],
  synapses: WeightedSynapse[],
  options: NeuralLayoutOptions,
): Map<string, NeuronPosition> {
  const positions = new Map<string, NeuronPosition>();
  const neuronMap = new Map(neurons.map((n) => [n.node.id, n]));
  const focusNeuron = neuronMap.get(focusId);
  if (!focusNeuron) return positions;

  const colGap = options.columnGap ?? JOURNEY_COL_GAP;
  const rowGap = options.rowGap ?? JOURNEY_ROW_GAP;
  const subColGap = options.subColumnGap ?? JOURNEY_SUB_COL_GAP;
  const maxPerCol = Math.max(1, options.maxPerSubColumn ?? JOURNEY_MAX_PER_COL);

  const { outgoing, incoming } = buildAdjacency(synapses);
  const upDist = bfsDistances(focusId, incoming, 2);
  const downDist = bfsDistances(focusId, outgoing, 2);

  const up1: NeuronNode[] = [];
  const up2: NeuronNode[] = [];
  const down1: NeuronNode[] = [];
  const down2: NeuronNode[] = [];
  const background: NeuronNode[] = [];

  for (const neuron of neurons) {
    const id = neuron.node.id;
    if (id === focusId) continue;

    const u = upDist.get(id);
    const d = downDist.get(id);

    if (d === 1) down1.push(neuron);
    else if (u === 1) up1.push(neuron);
    else if (d === 2) down2.push(neuron);
    else if (u === 2) up2.push(neuron);
    else background.push(neuron);
  }

  const byImportance = (a: NeuronNode, b: NeuronNode) =>
    b.activation - a.activation || a.node.id.localeCompare(b.node.id);
  up1.sort(byImportance);
  up2.sort(byImportance);
  down1.sort(byImportance);
  down2.sort(byImportance);
  background.sort(byImportance);

  // Place active neuron squarely at origin (0, 0)
  positions.set(focusId, {
    nodeId: focusId,
    x: 0,
    y: 0,
    layerKey: focusNeuron.layerKey,
    columnIndex: 0,
  });

  let maxHalfHeight = 60;
  if (up1.length > 0) {
    maxHalfHeight = Math.max(
      maxHalfHeight,
      placeColumnItems(up1, -colGap, -1, rowGap, subColGap, maxPerCol, -1, positions),
    );
  }
  if (up2.length > 0) {
    const up1Width = Math.max(1, Math.ceil(up1.length / maxPerCol)) * subColGap;
    maxHalfHeight = Math.max(
      maxHalfHeight,
      placeColumnItems(up2, -colGap - up1Width - colGap * 0.45, -2, rowGap, subColGap, maxPerCol, -1, positions),
    );
  }
  if (down1.length > 0) {
    maxHalfHeight = Math.max(
      maxHalfHeight,
      placeColumnItems(down1, colGap, 1, rowGap, subColGap, maxPerCol, 1, positions),
    );
  }
  if (down2.length > 0) {
    const down1Width = Math.max(1, Math.ceil(down1.length / maxPerCol)) * subColGap;
    maxHalfHeight = Math.max(
      maxHalfHeight,
      placeColumnItems(down2, colGap + down1Width + colGap * 0.45, 2, rowGap, subColGap, maxPerCol, 1, positions),
    );
  }

  // Park unrelated background neurons neatly below the journey corridor
  if (background.length > 0) {
    const bgCols = Math.min(12, Math.max(4, Math.ceil(Math.sqrt(background.length * 2))));
    const bgCellX = 110;
    const bgCellY = 66;
    const startY = maxHalfHeight + 170;
    const totalW = (Math.min(bgCols, background.length) - 1) * bgCellX;

    background.forEach((neuron, idx) => {
      const col = idx % bgCols;
      const row = Math.floor(idx / bgCols);
      positions.set(neuron.node.id, {
        nodeId: neuron.node.id,
        x: -totalW / 2 + col * bgCellX,
        y: startY + row * bgCellY,
        layerKey: neuron.layerKey,
        columnIndex: 99,
      });
    });
  }

  return positions;
}

function computeTopologicalFlowPositions(
  neurons: NeuronNode[],
  synapses: WeightedSynapse[],
  options: NeuralLayoutOptions,
): Map<string, NeuronPosition> {
  const positions = new Map<string, NeuronPosition>();
  if (neurons.length === 0) return positions;

  const colGap = options.columnGap ?? JOURNEY_COL_GAP;
  const rowGap = options.rowGap ?? JOURNEY_ROW_GAP;
  const subColGap = options.subColumnGap ?? JOURNEY_SUB_COL_GAP;
  const maxPerCol = Math.max(1, options.maxPerSubColumn ?? JOURNEY_MAX_PER_COL);

  const { outgoing, incoming } = buildAdjacency(synapses);
  const depthById = new Map<string, number>();

  // Start from true entrypoints (no incoming synapses), or highest out-in balance if cyclic
  let roots = neurons.filter((n) => (incoming.get(n.node.id)?.length ?? 0) === 0);
  if (roots.length === 0) {
    const sorted = [...neurons].sort(
      (a, b) =>
        ((outgoing.get(b.node.id)?.length ?? 0) - (incoming.get(b.node.id)?.length ?? 0)) -
        ((outgoing.get(a.node.id)?.length ?? 0) - (incoming.get(a.node.id)?.length ?? 0)),
    );
    roots = sorted.slice(0, Math.max(1, Math.min(4, sorted.length)));
  }

  const queue: string[] = [];
  for (const r of roots) {
    depthById.set(r.node.id, 0);
    queue.push(r.node.id);
  }

  const MAX_FLOW_COL = 7;
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const curDepth = depthById.get(cur) ?? 0;
    for (const next of outgoing.get(cur) ?? []) {
      const candidate = Math.min(MAX_FLOW_COL, curDepth + 1);
      const prev = depthById.get(next);
      if (prev === undefined) {
        depthById.set(next, candidate);
        queue.push(next);
      }
    }
  }

  // Assign any remaining unvisited cycle components
  for (const neuron of neurons) {
    if (!depthById.has(neuron.node.id)) {
      depthById.set(neuron.node.id, 1);
    }
  }

  const buckets = new Map<number, NeuronNode[]>();
  for (const neuron of neurons) {
    const depth = depthById.get(neuron.node.id) ?? 0;
    const list = buckets.get(depth);
    if (list) list.push(neuron);
    else buckets.set(depth, [neuron]);
  }

  const sortedDepths = [...buckets.keys()].sort((a, b) => a - b);
  const rawColumns = sortedDepths.map((d) =>
    [...buckets.get(d)!].sort((a, b) => b.activation - a.activation || a.node.id.localeCompare(b.node.id)),
  );
  const orderedColumns = orderColumnsByBarycenter(rawColumns, synapses, 3);

  let cursorX = 0;
  orderedColumns.forEach((items, colIdx) => {
    const subColCount = Math.ceil(items.length / maxPerCol);
    for (let sub = 0; sub < subColCount; sub++) {
      const slice = items.slice(sub * maxPerCol, (sub + 1) * maxPerCol);
      const totalHeight = (slice.length - 1) * rowGap;
      const staggerY = sub % 2 === 1 ? rowGap * 0.25 : 0;
      slice.forEach((neuron, rowIdx) => {
        positions.set(neuron.node.id, {
          nodeId: neuron.node.id,
          x: cursorX + sub * subColGap,
          y: -totalHeight / 2 + rowIdx * rowGap + staggerY,
          layerKey: neuron.layerKey,
          columnIndex: colIdx,
        });
      });
    }
    cursorX += (subColCount - 1) * subColGap + colGap;
  });

  // Center horizontally around X = 0
  let minX = Infinity;
  let maxX = -Infinity;
  for (const p of positions.values()) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
  }
  const centerX = (minX + maxX) / 2;
  for (const [id, pos] of positions.entries()) {
    positions.set(id, { ...pos, x: pos.x - centerX });
  }

  return positions;
}

/**
 * Journey layout designed for effortless hop-by-hop traversal without losing context:
 * - When a neuron is focused: centers it with upstream callers to the left and downstream dependencies to the right.
 * - Without focus: orders all neurons left-to-right by topological call depth with barycenter crossing minimization.
 */
export function computeJourneyPositions(
  neurons: NeuronNode[],
  synapses: WeightedSynapse[],
  options: NeuralLayoutOptions = {},
): Map<string, NeuronPosition> {
  if (neurons.length === 0) return new Map();
  if (options.focusNodeId && neurons.some((n) => n.node.id === options.focusNodeId)) {
    return computeFocusedJourneyPositions(options.focusNodeId, neurons, synapses, options);
  }
  return computeTopologicalFlowPositions(neurons, synapses, options);
}

