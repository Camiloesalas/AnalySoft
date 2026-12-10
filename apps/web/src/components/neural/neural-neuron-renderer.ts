import type {
  ImpactPropagationResult,
  NeuralGraphModel,
  NeuralLayerKey,
  NeuronNode,
  PropagationNode,
} from '@analysoft/core';
import type { CameraState } from './neural-camera';
import {
  HEALTH_COLORS,
  LAYER_COLORS,
  LAYER_LABELS,
  PROPAGATION_COLORS,
  type NeuralColorMode,
} from './neural-theme';

function resolveNeuronColor(neuron: NeuronNode, colorMode: NeuralColorMode): string {
  return colorMode === 'layer' ? LAYER_COLORS[neuron.layerKey] : HEALTH_COLORS[neuron.tier];
}

function resolveHaloColor(
  baseColor: string,
  isSelected: boolean,
  pNode: PropagationNode | undefined,
): string {
  if (isSelected) return `${PROPAGATION_COLORS.origin}33`;
  if (pNode?.direction === 'downstream') return `${PROPAGATION_COLORS.downstream}28`;
  if (pNode?.direction === 'upstream') return `${PROPAGATION_COLORS.upstream}28`;
  return `${baseColor}1f`;
}

export function drawLayerBackdrops(
  ctx: CanvasRenderingContext2D,
  model: NeuralGraphModel,
  camera: CameraState,
): void {
  const columns = new Map<NeuralLayerKey, { minX: number; maxX: number; minY: number; maxY: number }>();

  for (const pos of model.positions.values()) {
    const existing = columns.get(pos.layerKey);
    if (!existing) {
      columns.set(pos.layerKey, { minX: pos.x, maxX: pos.x, minY: pos.y, maxY: pos.y });
    } else {
      existing.minX = Math.min(existing.minX, pos.x);
      existing.maxX = Math.max(existing.maxX, pos.x);
      existing.minY = Math.min(existing.minY, pos.y);
      existing.maxY = Math.max(existing.maxY, pos.y);
    }
  }

  for (const [layerKey, box] of columns.entries()) {
    const padX = 72;
    const padY = 58;
    const x = box.minX - padX;
    const y = box.minY - padY;
    const w = box.maxX - box.minX + padX * 2;
    const h = box.maxY - box.minY + padY * 2;

    ctx.save();
    ctx.fillStyle = `${LAYER_COLORS[layerKey]}0d`;
    ctx.strokeStyle = `${LAYER_COLORS[layerKey]}30`;
    ctx.lineWidth = 1 / camera.zoom;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = `${LAYER_COLORS[layerKey]}cc`;
    ctx.font = '600 12px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(LAYER_LABELS[layerKey].toUpperCase(), (box.minX + box.maxX) / 2, y - 12);
    ctx.restore();
  }
}

export function drawNeurons(
  ctx: CanvasRenderingContext2D,
  model: NeuralGraphModel,
  camera: CameraState,
  colorMode: NeuralColorMode,
  selectedNodeId: string | null,
  hoveredNodeId: string | null,
  propagation: ImpactPropagationResult | null,
): void {
  const hasSelection = selectedNodeId !== null;
  const showAllLabels = camera.zoom >= 0.45;

  for (const neuron of model.neurons) {
    const pos = model.positions.get(neuron.node.id);
    if (!pos) continue;

    const pNode = propagation?.nodesById.get(neuron.node.id);
    const isSelected = neuron.node.id === selectedNodeId;
    const isHovered = neuron.node.id === hoveredNodeId;
    const isDimmed = hasSelection && !pNode && !isHovered;
    const baseColor = resolveNeuronColor(neuron, colorMode);

    ctx.save();
    ctx.globalAlpha = isDimmed ? 0.18 : 1;

    const haloRadius = neuron.radius + (isSelected ? 11 : pNode ? 7 : 4);
    ctx.fillStyle = resolveHaloColor(baseColor, isSelected, pNode);
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, haloRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, neuron.radius, 0, Math.PI * 2);
    ctx.fill();

    const alphaHex = Math.round((0.35 + neuron.activation * 0.55) * 255)
      .toString(16)
      .padStart(2, '0');
    ctx.fillStyle = `${baseColor}${alphaHex}`;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, Math.max(4, neuron.radius * 0.68), 0, Math.PI * 2);
    ctx.fill();

    const isEmphasized = isSelected || isHovered;
    ctx.strokeStyle = isSelected ? PROPAGATION_COLORS.origin : isHovered ? '#e2e8f0' : baseColor;
    ctx.lineWidth = isEmphasized ? 2.6 : 1.6;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, neuron.radius, 0, Math.PI * 2);
    ctx.stroke();

    if (showAllLabels || isEmphasized || Boolean(pNode)) {
      const fileName = neuron.node.id.split('/').pop() ?? neuron.node.id;
      ctx.font = `${isEmphasized ? '700' : '500'} 11px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = isSelected ? '#f5d0fe' : '#e2e8f0';
      ctx.fillText(fileName, pos.x, pos.y + neuron.radius + 14);
    }

    ctx.restore();
  }
}
