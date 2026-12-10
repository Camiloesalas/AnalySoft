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
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
}

const LAYOUT_LABELS: Record<GraphLayoutName, string> = {
  dagre: 'Jerárquico',
  breadthfirst: 'Árbol',
  cose: 'Libre',
};

const TIER_LABELS: Record<FilterTier, string> = {
  all: 'Todos',
  green: '🟢 Sano',
  yellow: '🟡 Riesgo',
  red: '🔴 Crítico',
};

const LEGEND_ITEMS: ReadonlyArray<[string, string]> = [
  ['🗄️', 'Base de Datos'],
  ['⚡', 'API / Controller'],
  ['⚙️', 'Servicio Lógico'],
  ['🎨', 'UI / Vista'],
  ['🛡️', 'Guard / Auth'],
  ['📦', 'Módulo'],
];

export function GraphControlsOverlay({
  viewMode,
  onViewModeChange,
  layout,
  onLayoutChange,
  filterTier,
  onFilterTierChange,
  onZoomIn,
  onZoomOut,
  onFit,
}: GraphControlsOverlayProps) {
  const zoomButtons = [
    { id: 'zoom-in', icon: '+', handler: onZoomIn },
    { id: 'zoom-out', icon: '−', handler: onZoomOut },
    { id: 'zoom-fit', icon: '⊡', handler: onFit },
  ];

  return (
    <>
      <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between gap-2 flex-wrap pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto flex-wrap">
          <div className="glass rounded-lg flex text-xs overflow-hidden border border-indigo-500/20">
            {(['grouped', 'detailed'] as const).map((m) => (
              <button
                key={m}
                id={`view-mode-${m}`}
                onClick={() => onViewModeChange(m)}
                className={`px-3 py-1.5 font-medium transition-colors flex items-center gap-1.5 ${
                  viewMode === m ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                {m === 'grouped' ? (
                  <>
                    <span>📂</span> Diagrama de Sistemas
                  </>
                ) : (
                  <>
                    <span>📄</span> Mapa de Archivos
                  </>
                )}
              </button>
            ))}
          </div>

          {viewMode === 'detailed' && (
            <div className="glass rounded-lg flex text-xs overflow-hidden">
              {(['dagre', 'breadthfirst', 'cose'] as const).map((l) => (
                <button
                  key={l}
                  id={`layout-${l}`}
                  onClick={() => onLayoutChange(l)}
                  className={`px-3 py-1.5 transition-colors ${
                    layout === l ? 'bg-indigo-600/80 text-white' : 'text-gray-400 hover:text-gray-200'
                  }`}
                >
                  {LAYOUT_LABELS[l]}
                </button>
              ))}
            </div>
          )}

          <div className="glass rounded-lg flex text-xs overflow-hidden">
            {(['all', 'green', 'yellow', 'red'] as const).map((t) => (
              <button
                key={t}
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
            id={btn.id}
            onClick={btn.handler}
            className="w-9 h-9 glass rounded-lg flex items-center justify-center text-gray-300 hover:text-white hover:border-indigo-500/40 transition-all text-base font-bold shadow-lg"
          >
            {btn.icon}
          </button>
        ))}
      </div>

      <div className="absolute bottom-4 left-4 z-10 glass rounded-xl p-3.5 text-xs max-w-xs space-y-2 border border-indigo-900/30">
        <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
          Leyenda de Iconografía
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] text-gray-300">
          {LEGEND_ITEMS.map(([icon, label]) => (
            <div key={label} className="flex items-center gap-1.5">
              <span>{icon}</span>
              {label}
            </div>
          ))}
        </div>
        <div className="pt-2 border-t border-gray-800/80 space-y-1">
          <div className="flex items-center justify-between text-[10px]">
            <span className="flex items-center gap-1 text-emerald-400">🟢 80-100 Sano</span>
            <span className="flex items-center gap-1 text-amber-400">🟡 50-79 Riesgo</span>
            <span className="flex items-center gap-1 text-red-400">🔴 0-49 Crítico</span>
          </div>
          <div className="flex items-center gap-2 text-[10px] text-gray-500">
            <span className="flex items-center gap-1">
              <span className="inline-block w-4 border-t-2 border-dashed border-red-400" /> Dep. Circular
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block w-4 border-t-2 border-indigo-400" /> Conexión activa
            </span>
          </div>
        </div>
      </div>
    </>
  );
}

