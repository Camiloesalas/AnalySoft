import type {
  ImpactPropagationResult,
  NeuralGraphModel,
  PropagationEdge,
} from '@analysoft/core';
import { PROPAGATION_COLORS } from './neural-theme';

export interface ControlPoint {
  cx: number;
  cy: number;
}

function computeControlPoint(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  hasReciprocal: boolean,
): ControlPoint {
  const mx = (sx + tx) / 2;
  const my = (sy + ty) / 2;
  const dx = tx - sx;
  const dy = ty - sy;
  const dist = Math.hypot(dx, dy) || 1;
  const curveOffset = hasReciprocal ? Math.min(48, dist * 0.22) : Math.min(24, dist * 0.08);
  return {
    cx: mx - (dy / dist) * curveOffset,
    cy: my + (dx / dist) * curveOffset,
  };
}

function evalQuadraticBezier(
  sx: number,
  sy: number,
  cx: number,
  cy: number,
  tx: number,
  ty: number,
  t: number,
): { x: number; y: number } {
  const inv = 1 - t;
  return {
    x: inv * inv * sx + 2 * inv * t * cx + t * t * tx,
    y: inv * inv * sy + 2 * inv * t * cy + t * t * ty,
  };
}

function indexActiveEdges(propagation: ImpactPropagationResult | null): Map<string, PropagationEdge> {
  const activeMap = new Map<string, PropagationEdge>();
  if (!propagation) return activeMap;
  for (const edge of propagation.activeEdges) {
    const existing = activeMap.get(edge.edgeId);
    if (!existing || edge.signalStrength > existing.signalStrength) {
      activeMap.set(edge.edgeId, edge);
    }
  }
  return activeMap;
}

export function drawSynapses(
  ctx: CanvasRenderingContext2D,
  model: NeuralGraphModel,
  propagation: ImpactPropagationResult | null,
  hasSelection: boolean,
): Map<string, ControlPoint> {
  const edgeSet = new Set(model.synapses.map((s) => s.id));
  const activeMap = indexActiveEdges(propagation);
  const controlPoints = new Map<string, ControlPoint>();

  for (const synapse of model.synapses) {
    const srcPos = model.positions.get(synapse.source);
    const tgtPos = model.positions.get(synapse.target);
    if (!srcPos || !tgtPos) continue;

    const hasReciprocal = edgeSet.has(`${synapse.target}->${synapse.source}`);
    const cp = computeControlPoint(srcPos.x, srcPos.y, tgtPos.x, tgtPos.y, hasReciprocal);
    controlPoints.set(synapse.id, cp);

    const active = activeMap.get(synapse.id);
    const isDimmed = hasSelection && !active;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(srcPos.x, srcPos.y);
    ctx.quadraticCurveTo(cp.cx, cp.cy, tgtPos.x, tgtPos.y);
    if (synapse.isCircular) ctx.setLineDash([6, 4]);

    if (active) {
      ctx.strokeStyle =
        active.direction === 'downstream'
          ? PROPAGATION_COLORS.downstream
          : PROPAGATION_COLORS.upstream;
      ctx.globalAlpha = 0.35 + 0.65 * active.signalStrength;
      ctx.lineWidth = 1.4 + synapse.normalizedWeight * 3.0;
    } else if (synapse.isCircular) {
      ctx.strokeStyle = PROPAGATION_COLORS.circular;
      ctx.globalAlpha = isDimmed ? 0.1 : 0.65;
      ctx.lineWidth = 1.2 + synapse.normalizedWeight * 2.2;
    } else {
      ctx.strokeStyle = '#6366f1';
      ctx.globalAlpha = isDimmed ? 0.07 : 0.16 + synapse.normalizedWeight * 0.28;
      ctx.lineWidth = 0.8 + synapse.normalizedWeight * 2.4;
    }

    ctx.stroke();
    ctx.restore();
  }

  return controlPoints;
}

export function drawActionPotentialPulses(
  ctx: CanvasRenderingContext2D,
  model: NeuralGraphModel,
  propagation: ImpactPropagationResult,
  controlPoints: Map<string, ControlPoint>,
  pulsePhaseSec: number,
): void {
  for (const edge of propagation.activeEdges) {
    const srcPos = model.positions.get(edge.source);
    const tgtPos = model.positions.get(edge.target);
    const cp = controlPoints.get(edge.edgeId);
    if (!srcPos || !tgtPos || !cp) continue;

    const rawT = (((pulsePhaseSec * 0.85 - edge.hop * 0.22) % 1) + 1) % 1;
    const t = edge.direction === 'upstream' ? 1 - rawT : rawT;
    const point = evalQuadraticBezier(srcPos.x, srcPos.y, cp.cx, cp.cy, tgtPos.x, tgtPos.y, t);
    const color =
      edge.direction === 'downstream'
        ? PROPAGATION_COLORS.downstream
        : PROPAGATION_COLORS.upstream;

    ctx.save();
    ctx.globalAlpha = 0.3 + 0.7 * edge.signalStrength;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(point.x, point.y, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.95;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(point.x, point.y, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

