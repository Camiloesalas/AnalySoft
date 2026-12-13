import type {
  NeuronNode,
  NeuronPosition,
  WeightedSynapse,
} from './neural-types';

interface IndexedEdge {
  src: number;
  tgt: number;
  weight: number;
}

function applyRepulsion(
  px: Float64Array,
  py: Float64Array,
  radii: Float64Array,
  fx: Float64Array,
  fy: Float64Array,
): void {
  const n = px.length;
  const repulsionK = 4800;
  const maxDistSq = 640_000;

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dx = px[i] - px[j];
      const dy = py[i] - py[j];
      const distSq = dx * dx + dy * dy + 1;
      if (distSq > maxDistSq) continue;
      const dist = Math.sqrt(distSq);
      const minSep = radii[i] + radii[j] + 24;
      const force = repulsionK / distSq + (dist < minSep ? (minSep - dist) * 0.45 : 0);
      const ux = dx / dist;
      const uy = dy / dist;

      fx[i] += ux * force;
      fy[i] += uy * force;
      fx[j] -= ux * force;
      fy[j] -= uy * force;
    }
  }
}

function applySprings(
  px: Float64Array,
  py: Float64Array,
  edgePairs: IndexedEdge[],
  fx: Float64Array,
  fy: Float64Array,
): void {
  const springRestLength = 150;
  for (const edge of edgePairs) {
    const dx = px[edge.tgt] - px[edge.src];
    const dy = py[edge.tgt] - py[edge.src];
    const dist = Math.sqrt(dx * dx + dy * dy) || 1;
    const springForce = (dist - springRestLength) * (0.04 + 0.06 * edge.weight);
    const ux = dx / dist;
    const uy = dy / dist;

    fx[edge.src] += ux * springForce;
    fy[edge.src] += uy * springForce;
    fx[edge.tgt] -= ux * springForce;
    fy[edge.tgt] -= uy * springForce;
  }
}

/**
 * Deterministic force-directed relaxation seeded from layered positions.
 */
export function computeOrganicPositionsFromSeed(
  neurons: NeuronNode[],
  synapses: WeightedSynapse[],
  initial: Map<string, NeuronPosition>,
): Map<string, NeuronPosition> {
  const n = neurons.length;
  if (n <= 1) return initial;

  const idxById = new Map<string, number>(neurons.map((neuron, i) => [neuron.node.id, i]));
  const px = new Float64Array(n);
  const py = new Float64Array(n);
  const radii = new Float64Array(n);

  neurons.forEach((neuron, i) => {
    const p = initial.get(neuron.node.id);
    px[i] = p?.x ?? 0;
    py[i] = p?.y ?? 0;
    radii[i] = neuron.radius;
  });

  const edgePairs: IndexedEdge[] = [];
  for (const s of synapses) {
    const src = idxById.get(s.source);
    const tgt = idxById.get(s.target);
    if (src !== undefined && tgt !== undefined && src !== tgt) {
      edgePairs.push({ src, tgt, weight: s.normalizedWeight });
    }
  }

  const iterations =
    n > 350 ? 12 : Math.max(18, Math.min(90, Math.round(5000 / Math.max(1, n))));
  for (let iter = 0; iter < iterations; iter++) {
    const fx = new Float64Array(n);
    const fy = new Float64Array(n);
    const cooling = 1 - iter / (iterations + 5);

    applyRepulsion(px, py, radii, fx, fy);
    applySprings(px, py, edgePairs, fx, fy);

    for (let i = 0; i < n; i++) {
      fx[i] -= px[i] * 0.015;
      fy[i] -= py[i] * 0.015;
      px[i] += Math.max(-35, Math.min(35, fx[i] * cooling));
      py[i] += Math.max(-35, Math.min(35, fy[i] * cooling));
    }
  }

  const result = new Map<string, NeuronPosition>();
  neurons.forEach((neuron, i) => {
    const base = initial.get(neuron.node.id);
    result.set(neuron.node.id, {
      nodeId: neuron.node.id,
      layerKey: base?.layerKey ?? 'unclassified',
      columnIndex: base?.columnIndex ?? 0,
      x: px[i],
      y: py[i],
    });
  });

  return result;
}

