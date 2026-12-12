'use client';

import React from 'react';
import type { FilterTier } from '@/hooks/useNodeFilter';
import type { GraphLayoutName, GraphViewMode } from './graph-layout-configs';

interface GraphControlsOverlayProps {
  viewMode: GraphViewMode;
  onViewModeChange: (m: GraphViewMode) => void;
  layout: GraphLayoutName;
  onLayoutChange: (l: GraphLayoutName) => void;
  filterTier: FilterTier;
  onFilterTierChange: (t: FilterTier) => void;
  cleanEdges: boolean;
  onToggleCleanEdges: () => void;
  hasSelection: boolean;
  focusNeighborsOnly: boolean;
  onToggleFocusNeighbors: () => void;
  visibleNodesCount: number;
  visibleEdgesCount: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFocusRoot: () => void;
  onFit: () => void;
}

const LAYOUT_LABELS: Record<GraphLayoutName, string> = {
  'dagre-lr': 'Izq → Der',
  'dagre-tb': 'Arriba ↓ Abajo',
  breadthfirst: 'Árbol',
};

const TIER_LABELS: Record<FilterTier, string> = {
  all: 'Todos',
  green: '🟢 Sano',
  yellow: '🟡 Riesgo',
  red: '🔴 Crítico',
};

export function GraphControlsOverlay({
  viewMode,
  onViewModeChange,
  layout,
  onLayoutChange,
  filterTier,
  onFilterTierChange,
  cleanEdges,
  onToggleCleanEdges,
  hasSelection,
  focusNeighborsOnly,
  onToggleFocusNeighbors,
  visibleNodesCount,
  visibleEdgesCount,
  onZoomIn,
  onZoomOut,
  onFocusRoot,
  onFit,
}: GraphControlsOverlayProps) {
  const zoomButtons = [
    { id: 'zoom-root', icon: '🏠', title: 'Ir a la carpeta raíz / inicio', handler: onFocusRoot },
    { id: 'zoom-in', icon: '+', title: 'Acercar', handler: onZoomIn },
    { id: 'zoom-out', icon: '−', title: 'Alejar', handler: onZoomOut },
    { id: 'zoom-fit', icon: '⊡', title: 'Ajustar todo a pantalla', handler: onFit },
  ];

  return (
    <>
      <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between gap-2 flex-wrap pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto flex-wrap">
          <div className="glass rounded-lg px-2.5 py-1.5 text-[11px] text-gray-300 border border-indigo-500/20 font-mono">
            {visibleNodesCount} nodos · {visibleEdgesCount} enlaces
          </div>

          <div className="glass rounded-lg flex text-xs overflow-hidden border border-indigo-500/20">
            {(['flow', 'grouped'] as const).map((m) => (
              <button
                key={m}
                type="button"
                id={`view-mode-${m}`}
                onClick={() => onViewModeChange(m)}
                className={`px-3 py-1.5 font-medium transition-colors flex items-center gap-1.5 ${
                  viewMode === m ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                {m === 'flow' ? (
                  <>
                    <span>🔀</span> Flujo Ordenado
                  </>
                ) : (
                  <>
                    <span>📂</span> Por Capas
                  </>
                )}
              </button>
            ))}
          </div>

          {viewMode === 'flow' && (
            <div className="glass rounded-lg flex text-xs overflow-hidden border border-indigo-500/20">
              {(['dagre-lr', 'dagre-tb', 'breadthfirst'] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  id={`layout-${l}`}
                  onClick={() => onLayoutChange(l)}
                  className={`px-2.5 py-1.5 transition-colors ${
                    layout === l ? 'bg-cyan-600/85 text-white font-medium' : 'text-gray-400 hover:text-gray-200'
                  }`}
                >
                  {LAYOUT_LABELS[l]}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={onToggleCleanEdges}
            title="Atenúa las líneas de fondo para evitar telarañas; pasa el mouse o haz clic en un nodo para iluminar sus conexiones"
            className={`glass rounded-lg px-2.5 py-1.5 text-xs font-medium border transition-colors ${
              cleanEdges
                ? 'border-cyan-500/45 text-cyan-300 bg-cyan-500/15'
                : 'border-indigo-500/20 text-gray-400 hover:text-gray-200'
            }`}
          >
            ✨ Líneas limpias
          </button>

          {hasSelection && (
            <button
              type="button"
              onClick={onToggleFocusNeighbors}
              title="Muestra únicamente el nodo seleccionado y sus conexiones directas"
              className={`glass rounded-lg px-2.5 py-1.5 text-xs font-medium border transition-colors ${
                focusNeighborsOnly
                  ? 'border-purple-500/60 text-purple-200 bg-purple-600/30'
                  : 'border-indigo-500/20 text-gray-300 hover:text-white'
              }`}
            >
              🎯 Solo conectados
            </button>
          )}

          <div className="glass rounded-lg flex text-xs overflow-hidden border border-indigo-500/20">
            {(['all', 'green', 'yellow', 'red'] as const).map((t) => (
              <button
                key={t}
                type="button"
                id={`filter-tier-${t}`}
                onClick={() => onFilterTierChange(t)}
                className={`px-2.5 py-1.5 transition-colors ${
                  filterTier === t ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                {TIER_LABELS[t]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="absolute bottom-4 right-4 z-10 flex flex-col gap-1.5">
        {zoomButtons.map((btn) => (
          <button
            key={btn.id}
            type="button"
            id={btn.id}
            title={btn.title}
            onClick={btn.handler}
            className="w-9 h-9 glass rounded-lg flex items-center justify-center text-gray-300 hover:text-white hover:border-indigo-500/40 transition-all text-base font-bold shadow-lg"
          >
            {btn.icon}
          </button>
        ))}
      </div>

      <div className="absolute bottom-4 left-4 z-10 glass rounded-xl px-3.5 py-2.5 text-[11px] space-y-1.5 border border-indigo-900/30">
        <div className="flex items-center gap-3 text-[10px]">
          <span className="flex items-center gap-1 text-emerald-400">🟢 80-100 Sano</span>
          <span className="flex items-center gap-1 text-amber-400">🟡 50-79 Riesgo</span>
          <span className="flex items-center gap-1 text-red-400">🔴 0-49 Crítico</span>
        </div>
        <div className="flex items-center gap-3 text-[10px] text-gray-400 pt-1 border-t border-gray-800/80">
          <span className="flex items-center gap-1 text-amber-300">
            <span className="inline-block w-3.5 border-t-2 border-amber-400" /> ↑ Quien lo llama
          </span>
          <span className="flex items-center gap-1 text-cyan-300">
            <span className="inline-block w-3.5 border-t-2 border-cyan-400" /> ↓ A quien llama
          </span>
          <span className="flex items-center gap-1 text-red-300">
            <span className="inline-block w-3.5 border-t-2 border-dashed border-red-400" /> Ciclo
          </span>
        </div>
      </div>
    </>
  );
}
