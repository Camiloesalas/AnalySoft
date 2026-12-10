import type { LayoutBounds, NeuronNode, NeuronPosition } from '@analysoft/core';

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
}

export const DEFAULT_MIN_ZOOM = 0.15;
export const DEFAULT_MAX_ZOOM = 3.5;

export function screenToWorld(
  screenX: number,
  screenY: number,
  camera: CameraState,
): { x: number; y: number } {
  return {
    x: (screenX - camera.x) / camera.zoom,
    y: (screenY - camera.y) / camera.zoom,
  };
}

export function worldToScreen(
  worldX: number,
  worldY: number,
  camera: CameraState,
): { x: number; y: number } {
  return {
    x: worldX * camera.zoom + camera.x,
    y: worldY * camera.zoom + camera.y,
  };
}

export function zoomAtPoint(
  camera: CameraState,
  factor: number,
  anchorScreenX: number,
  anchorScreenY: number,
  minZoom = DEFAULT_MIN_ZOOM,
  maxZoom = DEFAULT_MAX_ZOOM,
): CameraState {
  const nextZoom = Math.min(maxZoom, Math.max(minZoom, camera.zoom * factor));
  if (nextZoom === camera.zoom) {
    return camera;
  }

  const worldAnchor = screenToWorld(anchorScreenX, anchorScreenY, camera);
  return {
    x: anchorScreenX - worldAnchor.x * nextZoom,
    y: anchorScreenY - worldAnchor.y * nextZoom,
    zoom: nextZoom,
  };
}

export function fitBoundsCamera(
  bounds: LayoutBounds,
  viewportWidth: number,
  viewportHeight: number,
  padding = 90,
): CameraState {
  if (viewportWidth <= 0 || viewportHeight <= 0) {
    return { x: 0, y: 0, zoom: 1 };
  }

  const graphW = Math.max(120, bounds.maxX - bounds.minX);
  const graphH = Math.max(120, bounds.maxY - bounds.minY);
  const availW = Math.max(80, viewportWidth - padding * 2);
  const availH = Math.max(80, viewportHeight - padding * 2);

  const zoom = Math.min(1.35, Math.max(DEFAULT_MIN_ZOOM, Math.min(availW / graphW, availH / graphH)));
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerY = (bounds.minY + bounds.maxY) / 2;

  return {
    x: viewportWidth / 2 - centerX * zoom,
    y: viewportHeight / 2 - centerY * zoom,
    zoom,
  };
}

/**
 * Returns the topmost neuron under `(worldX, worldY)` or `null`.
 */
export function hitTestNeuron(
  worldX: number,
  worldY: number,
  neurons: NeuronNode[],
  positions: Map<string, NeuronPosition>,
  tolerance = 5,
): NeuronNode | null {
  for (let i = neurons.length - 1; i >= 0; i--) {
    const neuron = neurons[i];
    const pos = positions.get(neuron.node.id);
    if (!pos) continue;

    const dx = worldX - pos.x;
    const dy = worldY - pos.y;
    const hitRadius = neuron.radius + tolerance;
    if (dx * dx + dy * dy <= hitRadius * hitRadius) {
      return neuron;
    }
  }
  return null;
}

