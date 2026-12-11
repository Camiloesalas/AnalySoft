import type {
  ImpactPropagationResult,
  NeuralGraphModel,
  NeuralLayoutMode,
} from '@analysoft/core';
import type { CameraState } from './neural-camera';
import { drawJourneyBackdrops, drawLayerBackdrops, drawNeurons } from './neural-neuron-renderer';
import { drawActionPotentialPulses, drawSynapses } from './neural-synapse-renderer';
import { NEURAL_CANVAS_BG, type NeuralColorMode } from './neural-theme';

export interface RenderSceneParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  dpr: number;
  camera: CameraState;
  model: NeuralGraphModel;
  layoutMode: NeuralLayoutMode;
  colorMode: NeuralColorMode;
  selectedNodeId: string | null;
  hoveredNodeId: string | null;
  propagation: ImpactPropagationResult | null;
  pulsePhaseSec: number;
  pulsesEnabled: boolean;
  trailIds?: readonly string[];
}

export function renderNeuralScene(params: RenderSceneParams): void {
  const {
    ctx,
    width,
    height,
    dpr,
    camera,
    model,
    layoutMode,
    colorMode,
    selectedNodeId,
    hoveredNodeId,
    propagation,
    pulsePhaseSec,
    pulsesEnabled,
    trailIds = [],
  } = params;

  const scale = Math.min(2, Math.max(1, dpr));
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = NEURAL_CANVAS_BG;
  ctx.fillRect(0, 0, width, height);

  ctx.translate(camera.x, camera.y);
  ctx.scale(camera.zoom, camera.zoom);

  const hasActiveSelection = selectedNodeId !== null && model.neuronMap.has(selectedNodeId);

  if (layoutMode === 'layered' && model.neurons.length > 0) {
    drawLayerBackdrops(ctx, model, camera);
  } else if (layoutMode === 'journey' && model.neurons.length > 0) {
    drawJourneyBackdrops(ctx, model, camera, hasActiveSelection);
  }

  const controlPoints = drawSynapses(ctx, model, propagation, hasActiveSelection, trailIds);

  if (pulsesEnabled && propagation && propagation.activeEdges.length > 0) {
    drawActionPotentialPulses(ctx, model, propagation, controlPoints, pulsePhaseSec);
  }

  drawNeurons(
    ctx,
    model,
    camera,
    colorMode,
    hasActiveSelection ? selectedNodeId : null,
    hoveredNodeId,
    propagation,
    trailIds,
  );
  ctx.restore();
}
