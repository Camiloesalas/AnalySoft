'use client';

import { useCallback, useEffect, useRef } from 'react';
import type {
  ImpactPropagationResult,
  NeuralGraphModel,
  NeuralLayoutMode,
} from '@analysoft/core';
import type { GraphNode } from '@analysoft/types';
import {
  fitBoundsCamera,
  focusNeighborhoodCamera,
  focusNeuronCamera,
  lerpCamera,
  type CameraState,
} from './neural-camera';
import { renderNeuralScene } from './neural-canvas-renderer';
import type { NeuralColorMode } from './neural-theme';
import { useNeuralPointer } from './useNeuralPointer';
import { useNeuralPulses } from './useNeuralPulses';

interface UseNeuralCanvasParams {
  model: NeuralGraphModel;
  layoutMode: NeuralLayoutMode;
  colorMode: NeuralColorMode;
  selectedNodeId: string | null;
  propagation: ImpactPropagationResult | null;
  pulsesEnabled: boolean;
  isActive: boolean;
  trailIds: readonly string[];
  autoFollow: boolean;
  onSelectNode: (node: GraphNode | null) => void;
}

const CAMERA_FLY_MS = 320;

export function useNeuralCanvas(params: UseNeuralCanvasParams) {
  const {
    model,
    layoutMode,
    colorMode,
    selectedNodeId,
    propagation,
    pulsesEnabled,
    isActive,
    trailIds,
    autoFollow,
    onSelectNode,
  } = params;

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cameraRef = useRef<CameraState>({ x: 0, y: 0, zoom: 1 });
  const sizeRef = useRef({ width: 0, height: 0 });
  const hoveredIdRef = useRef<string | null>(null);
  const pulsePhaseRef = useRef(0);
  const lastFittedLayoutRef = useRef<string | null>(null);
  const lastFocusedNodeRef = useRef<string | null>(null);
  const flyRafRef = useRef<number | null>(null);
  const renderParamsRef = useRef({
    model,
    layoutMode,
    colorMode,
    selectedNodeId,
    propagation,
    pulsesEnabled,
    trailIds,
  });

  useEffect(() => {
    renderParamsRef.current = {
      model,
      layoutMode,
      colorMode,
      selectedNodeId,
      propagation,
      pulsesEnabled,
      trailIds,
    };
  }, [model, layoutMode, colorMode, selectedNodeId, propagation, pulsesEnabled, trailIds]);

  const cancelFly = useCallback(() => {
    if (flyRafRef.current !== null) {
      window.cancelAnimationFrame(flyRafRef.current);
      flyRafRef.current = null;
    }
  }, []);

  const drawFrame = useCallback((phaseSec = pulsePhaseRef.current) => {
    const canvas = canvasRef.current;
    const { width, height } = sizeRef.current;
    if (!canvas || width <= 0 || height <= 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    pulsePhaseRef.current = phaseSec;
    const cur = renderParamsRef.current;
    renderNeuralScene({
      ctx,
      width,
      height,
      dpr: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
      camera: cameraRef.current,
      model: cur.model,
      layoutMode: cur.layoutMode,
      colorMode: cur.colorMode,
      selectedNodeId: cur.selectedNodeId,
      hoveredNodeId: hoveredIdRef.current,
      propagation: cur.propagation,
      pulsePhaseSec: phaseSec,
      pulsesEnabled: cur.pulsesEnabled,
      trailIds: cur.trailIds,
    });
  }, []);

  const animateCameraTo = useCallback(
    (target: CameraState) => {
      cancelFly();
      const from = { ...cameraRef.current };
      const startTime = performance.now();

      const step = (now: number) => {
        const progress = Math.min(1, (now - startTime) / CAMERA_FLY_MS);
        cameraRef.current = lerpCamera(from, target, progress);
        drawFrame(pulsePhaseRef.current);
        if (progress < 1) {
          flyRafRef.current = window.requestAnimationFrame(step);
        } else {
          flyRafRef.current = null;
        }
      };

      flyRafRef.current = window.requestAnimationFrame(step);
    },
    [cancelFly, drawFrame],
  );

  const fitView = useCallback(() => {
    cancelFly();
    const { width, height } = sizeRef.current;
    if (width <= 0 || height <= 0) return;
    cameraRef.current = fitBoundsCamera(renderParamsRef.current.model.bounds, width, height);
    drawFrame(pulsePhaseRef.current);
  }, [cancelFly, drawFrame]);

  const flyToNode = useCallback(
    (nodeId: string) => {
      const { width, height } = sizeRef.current;
      if (width <= 0 || height <= 0) return;
      const cur = renderParamsRef.current;
      const pos = cur.model.positions.get(nodeId);
      if (!pos) return;

      if (cur.layoutMode === 'journey') {
        const neighborIds = new Set<string>([nodeId]);
        for (const s of cur.model.synapses) {
          if (s.source === nodeId) neighborIds.add(s.target);
          if (s.target === nodeId) neighborIds.add(s.source);
        }
        const target =
          focusNeighborhoodCamera(cur.model.positions, neighborIds, width, height, 115) ??
          focusNeuronCamera(pos, width, height, cameraRef.current.zoom);
        animateCameraTo(target);
        return;
      }

      const target = focusNeuronCamera(pos, width, height, cameraRef.current.zoom);
      animateCameraTo(target);
    },
    [animateCameraTo],
  );

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      const width = Math.max(0, Math.floor(rect.width));
      const height = Math.max(0, Math.floor(rect.height));
      if (width === 0 || height === 0) return;

      const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      const isInitial = sizeRef.current.width === 0;
      sizeRef.current = { width, height };
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      if (isInitial) {
        cameraRef.current = fitBoundsCamera(renderParamsRef.current.model.bounds, width, height);
        lastFittedLayoutRef.current = `${renderParamsRef.current.layoutMode}:${renderParamsRef.current.model.neurons.length}`;
      }
      drawFrame(pulsePhaseRef.current);
    };

    syncSize();
    const observer = new ResizeObserver(syncSize);
    observer.observe(container);
    return () => {
      observer.disconnect();
      cancelFly();
    };
  }, [drawFrame, cancelFly]);

  useEffect(() => {
    if (!isActive) {
      cancelFly();
      return;
    }

    const layoutKey = `${layoutMode}:${model.neurons.length}`;
    if (lastFittedLayoutRef.current !== layoutKey) {
      lastFittedLayoutRef.current = layoutKey;
      if (selectedNodeId && autoFollow && model.positions.has(selectedNodeId)) {
        lastFocusedNodeRef.current = selectedNodeId;
        flyToNode(selectedNodeId);
      } else {
        fitView();
      }
      return;
    }

    if (selectedNodeId && autoFollow && selectedNodeId !== lastFocusedNodeRef.current) {
      lastFocusedNodeRef.current = selectedNodeId;
      flyToNode(selectedNodeId);
      return;
    }

    if (!selectedNodeId) {
      lastFocusedNodeRef.current = null;
    }

    drawFrame(pulsePhaseRef.current);
  }, [
    model,
    layoutMode,
    isActive,
    autoFollow,
    selectedNodeId,
    colorMode,
    propagation,
    pulsesEnabled,
    trailIds,
    fitView,
    flyToNode,
    drawFrame,
    cancelFly,
  ]);

  useNeuralPulses({
    isActive,
    pulsesEnabled,
    selectedNodeId,
    propagation,
    drawFrame,
  });

  const { tooltip, handleZoomButton, canvasHandlers } = useNeuralPointer({
    canvasRef,
    cameraRef,
    sizeRef,
    hoveredIdRef,
    model,
    drawFrame,
    onSelectNode,
  });

  const wrappedHandlers = {
    ...canvasHandlers,
    onPointerDown: (e: React.PointerEvent<HTMLCanvasElement>) => {
      cancelFly();
      canvasHandlers.onPointerDown(e);
    },
    onWheel: (e: React.WheelEvent<HTMLCanvasElement>) => {
      cancelFly();
      canvasHandlers.onWheel(e);
    },
  };

  return {
    containerRef,
    canvasRef,
    tooltip,
    fitView,
    flyToNode,
    handleZoomButton,
    canvasHandlers: wrappedHandlers,
  };
}
