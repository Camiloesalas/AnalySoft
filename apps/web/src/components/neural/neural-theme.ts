import type { HealthTier, NeuralLayerKey } from '@analysoft/core';

export type NeuralColorMode = 'health' | 'layer';

export const NEURAL_CANVAS_BG = '#030712';

export const HEALTH_COLORS: Record<HealthTier, string> = {
  green: '#10b981',
  yellow: '#f59e0b',
  red: '#ef4444',
};

export const LAYER_COLORS: Record<NeuralLayerKey, string> = {
  presentation: '#8b5cf6',
  application: '#6366f1',
  domain: '#06b6d4',
  infrastructure: '#f59e0b',
  unclassified: '#64748b',
};

export const LAYER_LABELS: Record<NeuralLayerKey, string> = {
  presentation: 'Presentación',
  application: 'Aplicación',
  domain: 'Dominio',
  infrastructure: 'Infraestructura',
  unclassified: 'Sin Capa',
};

export const PROPAGATION_COLORS = {
  origin: '#a855f7',
  downstream: '#06b6d4',
  upstream: '#f59e0b',
  circular: '#f43f5e',
} as const;

