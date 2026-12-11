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
 * Computes a camera centered on a single neuron at a comfortable reading zoom.
 */
export function focusNeuronCamera(
  pos: { x: number; y: number },
  viewportWidth: number,
  viewportHeight: number,
  currentZoom: number,
  minFocusZoom = 0.85,
): CameraState {
  if (viewportWidth <= 0 || viewportHeight <= 0) {
    return { x: 0, y: 0, zoom: 1 };
  }
  const zoom = Math.min(1.65, Math.max(currentZoom, minFocusZoom));
  return {
    x: viewportWidth / 2 - pos.x * zoom,
    y: viewportHeight / 2 - pos.y * zoom,
    zoom,
  };
}

/**
 * Frames the active neuron together with its direct neighborhood (used in Journey mode).
 */
export function focusNeighborhoodCamera(
  positions: Map<string, NeuronPosition>,
  targetIds: Iterable<string>,
  viewportWidth: number,
  viewportHeight: number,
  padding = 120,
): CameraState | null {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let count = 0;

  for (const id of targetIds) {
    const p = positions.get(id);
    if (!p) continue;
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
    count++;
  }

  if (count === 0) return null;
  return fitBoundsCamera({ minX, maxX, minY, maxY }, viewportWidth, viewportHeight, padding);
}

export function easeOutCubic(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return 1 - Math.pow(1 - clamped, 3);
}

export function lerpCamera(from: CameraState, to: CameraState, rawT: number): CameraState {
  const t = easeOutCubic(rawT);
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
    zoom: from.zoom + (to.zoom - from.zoom) * t,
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
