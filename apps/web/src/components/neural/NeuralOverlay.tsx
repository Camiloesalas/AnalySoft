'use client';

import React from 'react';
import type {
  ImpactPropagationResult,
  NeuralLayoutMode,
  NeuronNode,
  SynapseDirection,
} from '@analysoft/core';
import type { FilterTier } from '@/hooks/useNodeFilter';
import {
  HEALTH_COLORS,
  LAYER_COLORS,
  LAYER_LABELS,
  PROPAGATION_COLORS,
  type NeuralColorMode,
} from './neural-theme';

export interface NeuralTooltipState {
  neuron: NeuronNode;
  screenX: number;
  screenY: number;
}

interface NeuralOverlayProps {
  neuronCount: number;
  synapseCount: number;
  direction: SynapseDirection;
  onDirectionChange: (dir: SynapseDirection) => void;
  layoutMode: NeuralLayoutMode;
  onLayoutModeChange: (mode: NeuralLayoutMode) => void;
  colorMode: NeuralColorMode;
  onColorModeChange: (mode: NeuralColorMode) => void;
  pulsesEnabled: boolean;
  onTogglePulses: () => void;
  autoFollow: boolean;
  onToggleAutoFollow: () => void;
  filterTier: FilterTier;
  onFilterTierChange: (tier: FilterTier) => void;
  propagation: ImpactPropagationResult | null;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitView: () => void;
  tooltip: NeuralTooltipState | null;
}

export function NeuralOverlay({
  neuronCount,
  synapseCount,
  direction,
  onDirectionChange,
  layoutMode,
  onLayoutModeChange,
  colorMode,
  onColorModeChange,
  pulsesEnabled,
  onTogglePulses,
  autoFollow,
  onToggleAutoFollow,
  filterTier,
  onFilterTierChange,
  propagation,
  onZoomIn,
  onZoomOut,
  onFitView,
  tooltip,
}: NeuralOverlayProps) {
  const activePropagationNode = tooltip
    ? propagation?.nodesById.get(tooltip.neuron.node.id)
    : undefined;

  return (
    <>
      <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2 max-w-[calc(100%-24px)]">
        <div className="glass rounded-lg px-3 py-1.5 text-xs flex items-center gap-2 border border-indigo-500/20">
          <span className="font-semibold text-indigo-300">🧠 Mapa Neuronal</span>
          <span className="text-gray-400">
            {neuronCount} neuronas · {synapseCount} sinapsis
          </span>
        </div>

        <div className="glass rounded-lg flex text-xs overflow-hidden border border-indigo-500/20">
          <button
            type="button"
            onClick={() => onLayoutModeChange('journey')}
            className={`px-2.5 py-1.5 font-medium transition-colors ${
              layoutMode === 'journey' ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            🧭 Ruta
          </button>
          <button
            type="button"
            onClick={() => onLayoutModeChange('layered')}
            className={`px-2.5 py-1.5 font-medium transition-colors ${
              layoutMode === 'layered' ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            Capas
          </button>
          <button
            type="button"
            onClick={() => onLayoutModeChange('organic')}
            className={`px-2.5 py-1.5 font-medium transition-colors ${
              layoutMode === 'organic' ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            Orgánico
          </button>
        </div>

        <div className="glass rounded-lg flex text-xs overflow-hidden border border-indigo-500/20">
          {(
            [
              ['both', 'Ambas'],
              ['upstream', 'Upstream ↑'],
              ['downstream', 'Downstream ↓'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => onDirectionChange(val)}
              className={`px-2.5 py-1.5 font-medium transition-colors ${
                direction === val ? 'bg-cyan-600 text-white' : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="glass rounded-lg flex text-xs overflow-hidden border border-indigo-500/20">
          <button
            type="button"
            onClick={() => onColorModeChange('health')}
            className={`px-2.5 py-1.5 font-medium transition-colors ${
              colorMode === 'health' ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            Salud
          </button>
          <button
            type="button"
            onClick={() => onColorModeChange('layer')}
            className={`px-2.5 py-1.5 font-medium transition-colors ${
              colorMode === 'layer' ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            Capas
          </button>
        </div>

        <button
          type="button"
          onClick={onTogglePulses}
          className={`glass rounded-lg px-2.5 py-1.5 text-xs font-medium border transition-colors ${
            pulsesEnabled
              ? 'border-cyan-500/40 text-cyan-300 bg-cyan-500/15'
              : 'border-indigo-500/20 text-gray-400 hover:text-gray-200'
          }`}
        >
          ⚡ Pulsos
        </button>

        <button
          type="button"
          onClick={onToggleAutoFollow}
          title="Volar automáticamente hacia la neurona seleccionada"
          className={`glass rounded-lg px-2.5 py-1.5 text-xs font-medium border transition-colors ${
            autoFollow
              ? 'border-purple-500/40 text-purple-200 bg-purple-500/15'
              : 'border-indigo-500/20 text-gray-400 hover:text-gray-200'
          }`}
        >
          🎯 Seguir
        </button>

        <select
          aria-label="Filtrar por salud"
          value={filterTier}
          onChange={(e) => onFilterTierChange(e.target.value as FilterTier)}
          className="glass rounded-lg px-2.5 py-1.5 text-xs text-gray-200 border border-indigo-500/20 bg-slate-900/80 focus:outline-none"
        >
          <option value="all">Todos</option>
          <option value="green">🟢 Sanos</option>
          <option value="yellow">🟡 Riesgo</option>
          <option value="red">🔴 Críticos</option>
        </select>

        {propagation && propagation.nodesById.size > 0 && (
          <div className="glass rounded-lg px-3 py-1.5 text-xs flex items-center gap-2 border border-purple-500/30">
            <span className="text-amber-300 font-medium">↑ {propagation.upstreamCount} callers</span>
            <span className="text-gray-600">·</span>
            <span className="text-cyan-300 font-medium">↓ {propagation.downstreamCount} deps</span>
          </div>
        )}
      </div>

      <div className="absolute bottom-3 left-3 z-10 glass rounded-lg px-3 py-2 text-[11px] text-gray-300 flex flex-wrap items-center gap-3 border border-indigo-500/20">
        {colorMode === 'health' ? (
          <>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: HEALTH_COLORS.green }} />
              Sano
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: HEALTH_COLORS.yellow }} />
              Riesgo
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: HEALTH_COLORS.red }} />
              Crítico
            </span>
          </>
        ) : (
          Object.entries(LAYER_COLORS).map(([key, color]) => (
            <span key={key} className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />
              {LAYER_LABELS[key as keyof typeof LAYER_LABELS]}
            </span>
          ))
        )}
        <span className="text-gray-600">|</span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-0.5 inline-block" style={{ background: PROPAGATION_COLORS.downstream }} />
          Downstream
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-0.5 inline-block" style={{ background: PROPAGATION_COLORS.upstream }} />
          Upstream
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-0.5 inline-block border-t border-dashed" style={{ borderColor: PROPAGATION_COLORS.circular }} />
          Ciclo
        </span>
      </div>

      <div className="absolute bottom-3 right-3 z-10 glass rounded-lg flex flex-col overflow-hidden border border-indigo-500/20 text-xs">
        <button
          type="button"
          aria-label="Acercar"
          onClick={onZoomIn}
          className="px-3 py-2 text-gray-200 hover:bg-indigo-600/30 transition-colors"
        >
          +
        </button>
        <button
          type="button"
          aria-label="Alejar"
          onClick={onZoomOut}
          className="px-3 py-2 text-gray-200 hover:bg-indigo-600/30 border-t border-indigo-500/20 transition-colors"
        >
          −
        </button>
        <button
          type="button"
          aria-label="Ajustar vista"
          onClick={onFitView}
          className="px-3 py-2 text-gray-200 hover:bg-indigo-600/30 border-t border-indigo-500/20 transition-colors"
        >
          ⊡
        </button>
      </div>

      {tooltip && (
        <div
          className="pointer-events-none absolute z-20 glass rounded-lg px-3 py-2 text-xs border border-indigo-500/30 shadow-xl max-w-xs"
          style={{
            left: Math.max(12, tooltip.screenX + 14),
            top: Math.max(12, tooltip.screenY + 14),
          }}
        >
          <div className="font-semibold text-white truncate">{tooltip.neuron.node.id}</div>
          <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] text-gray-300">
            <span>Salud: {tooltip.neuron.node.healthScore.toFixed(0)}</span>
            <span>Activación: {Math.round(tooltip.neuron.activation * 100)}%</span>
            <span>Capa: {LAYER_LABELS[tooltip.neuron.layerKey]}</span>
            <span>LOC: {tooltip.neuron.node.loc}</span>
            <span>fanIn: {tooltip.neuron.node.metrics.fanIn}</span>
            <span>fanOut: {tooltip.neuron.node.metrics.fanOut}</span>
          </div>
          {activePropagationNode && activePropagationNode.direction !== 'origin' && (
            <div className="mt-1.5 pt-1 border-t border-indigo-500/20 text-[11px] text-cyan-300">
              Señal ({activePropagationNode.direction}):{' '}
              {Math.round(activePropagationNode.signalStrength * 100)}% · salto{' '}
              {activePropagationNode.hop}
            </div>
          )}
        </div>
      )}
    </>
  );
}

