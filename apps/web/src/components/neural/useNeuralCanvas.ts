'use client';

import { useCallback, useEffect, useRef } from 'react';
import type {
  ImpactPropagationResult,
  NeuralGraphModel,
  NeuralLayoutMode,
} from '@analysoft/core';
import type { GraphNode } from '@analysoft/types';
import { fitBoundsCamera, type CameraState } from './neural-camera';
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
  onSelectNode: (node: GraphNode | null) => void;
}

export function useNeuralCanvas(params: UseNeuralCanvasParams) {
  const {
    model,
    layoutMode,
    colorMode,
    selectedNodeId,
    propagation,
    pulsesEnabled,
    isActive,
    onSelectNode,
  } = params;

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cameraRef = useRef<CameraState>({ x: 0, y: 0, zoom: 1 });
  const sizeRef = useRef({ width: 0, height: 0 });
  const hoveredIdRef = useRef<string | null>(null);
  const pulsePhaseRef = useRef(0);
  const lastFittedModelRef = useRef<NeuralGraphModel | null>(null);
  const renderParamsRef = useRef({
    model,
    layoutMode,
    colorMode,
    selectedNodeId,
    propagation,
    pulsesEnabled,
  });

  useEffect(() => {
    renderParamsRef.current = {
      model,
      layoutMode,
      colorMode,
      selectedNodeId,
      propagation,
      pulsesEnabled,
    };
  }, [model, layoutMode, colorMode, selectedNodeId, propagation, pulsesEnabled]);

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
    });
  }, []);

  const fitView = useCallback(() => {
    const { width, height } = sizeRef.current;
    if (width <= 0 || height <= 0) return;
    cameraRef.current = fitBoundsCamera(renderParamsRef.current.model.bounds, width, height);
    lastFittedModelRef.current = renderParamsRef.current.model;
    drawFrame(pulsePhaseRef.current);
  }, [drawFrame]);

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
        lastFittedModelRef.current = renderParamsRef.current.model;
      }
      drawFrame(pulsePhaseRef.current);
    };

    syncSize();
    const observer = new ResizeObserver(syncSize);
    observer.observe(container);
    return () => observer.disconnect();
  }, [drawFrame]);

  useEffect(() => {
    if (isActive && lastFittedModelRef.current !== model) {
      fitView();
    } else if (isActive) {
      drawFrame(pulsePhaseRef.current);
    }
  }, [model, isActive, fitView, drawFrame, colorMode, selectedNodeId, propagation, pulsesEnabled]);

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

  return { containerRef, canvasRef, tooltip, fitView, handleZoomButton, canvasHandlers };
}
