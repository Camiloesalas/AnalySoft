'use client';

import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import type { NeuralGraphModel } from '@analysoft/core';
import type { GraphNode } from '@analysoft/types';
import {
  hitTestNeuron,
  screenToWorld,
  zoomAtPoint,
  type CameraState,
} from './neural-camera';
import type { NeuralTooltipState } from './NeuralOverlay';

interface DragState {
  active: boolean;
  moved: boolean;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
}

interface UseNeuralPointerParams {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  cameraRef: React.MutableRefObject<CameraState>;
  sizeRef: React.MutableRefObject<{ width: number; height: number }>;
  hoveredIdRef: React.MutableRefObject<string | null>;
  model: NeuralGraphModel;
  drawFrame: (phaseSec?: number) => void;
  onSelectNode: (node: GraphNode | null) => void;
}

export function useNeuralPointer({
  canvasRef,
  cameraRef,
  sizeRef,
  hoveredIdRef,
  model,
  drawFrame,
  onSelectNode,
}: UseNeuralPointerParams) {
  const dragRef = useRef<DragState>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
  });
  const [tooltip, setTooltip] = useState<NeuralTooltipState | null>(null);

  useEffect(() => {
    hoveredIdRef.current = null;
    setTooltip(null);
  }, [model, hoveredIdRef]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      if (Math.hypot(e.clientX - dragRef.current.startX, e.clientY - dragRef.current.startY) > 4) {
        dragRef.current.moved = true;
      }
      cameraRef.current = {
        ...cameraRef.current,
        x: cameraRef.current.x + dx,
        y: cameraRef.current.y + dy,
      };
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      drawFrame();
      return;
    }

    const world = screenToWorld(sx, sy, cameraRef.current);
    const hit = hitTestNeuron(world.x, world.y, model.neurons, model.positions);
    const nextHoverId = hit?.node.id ?? null;

    if (nextHoverId !== hoveredIdRef.current) {
      hoveredIdRef.current = nextHoverId;
      drawFrame();
    }
    setTooltip(hit ? { neuron: hit, screenX: sx, screenY: sy } : null);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    if (wasMoved || !canvasRef.current) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const world = screenToWorld(e.clientX - rect.left, e.clientY - rect.top, cameraRef.current);
    const hit = hitTestNeuron(world.x, world.y, model.neurons, model.positions);
    onSelectNode(hit ? hit.node : null);
  };

  const handlePointerLeave = () => {
    dragRef.current.active = false;
    if (hoveredIdRef.current !== null) {
      hoveredIdRef.current = null;
      drawFrame();
    }
    setTooltip(null);
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    cameraRef.current = zoomAtPoint(
      cameraRef.current,
      factor,
      e.clientX - rect.left,
      e.clientY - rect.top,
    );
    drawFrame();
  };

  const handleZoomButton = (factor: number) => {
    const { width, height } = sizeRef.current;
    cameraRef.current = zoomAtPoint(cameraRef.current, factor, width / 2, height / 2);
    drawFrame();
  };

  return {
    tooltip,
    handleZoomButton,
    canvasHandlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerLeave: handlePointerLeave,
      onWheel: handleWheel,
    },
  };
}

