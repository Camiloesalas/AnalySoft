'use client';

import { useEffect } from 'react';
import type { ImpactPropagationResult } from '@analysoft/core';

interface UseNeuralPulsesParams {
  isActive: boolean;
  pulsesEnabled: boolean;
  selectedNodeId: string | null;
  propagation: ImpactPropagationResult | null;
  drawFrame: (phaseSec?: number) => void;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function useNeuralPulses({
  isActive,
  pulsesEnabled,
  selectedNodeId,
  propagation,
  drawFrame,
}: UseNeuralPulsesParams): void {
  useEffect(() => {
    const hasActiveEdges = (propagation?.activeEdges.length ?? 0) > 0;
    const shouldAnimate =
      isActive && pulsesEnabled && selectedNodeId !== null && hasActiveEdges && !prefersReducedMotion();

    if (!shouldAnimate) {
      if (isActive) drawFrame();
      return;
    }

    let rafId = 0;
    const startMs = performance.now();
    const tick = (now: number) => {
      if (!document.hidden) drawFrame((now - startMs) / 1000);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isActive, pulsesEnabled, selectedNodeId, propagation, drawFrame]);
}

