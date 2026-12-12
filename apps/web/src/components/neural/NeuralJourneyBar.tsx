'use client';

import React, { useState } from 'react';
import type { NeuronNode } from '@analysoft/core';

interface NeighborHop {
  id: string;
  label: string;
  weight: number;
  isCircular: boolean;
}

interface NeuralJourneyBarProps {
  selectedNeuron: NeuronNode | null;
  trailIds: readonly string[];
  historyIndex: number;
  canGoBack: boolean;
  canGoForward: boolean;
  upstreamNeighbors: readonly NeighborHop[];
  downstreamNeighbors: readonly NeighborHop[];
  onHopTo: (nodeId: string) => void;
  onJumpToHistoryIndex: (index: number) => void;
  onBack: () => void;
  onForward: () => void;
  onCenterCurrent: () => void;
  onResetJourney: () => void;
}

const MAX_VISIBLE_HOPS = 6;

function shortName(id: string): string {
  return id.split('/').pop() ?? id;
}

export function NeuralJourneyBar({
  selectedNeuron,
  trailIds,
  historyIndex,
  canGoBack,
  canGoForward,
  upstreamNeighbors,
  downstreamNeighbors,
  onHopTo,
  onJumpToHistoryIndex,
  onBack,
  onForward,
  onCenterCurrent,
  onResetJourney,
}: NeuralJourneyBarProps) {
  const [showAllUp, setShowAllUp] = useState(false);
  const [showAllDown, setShowAllDown] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);

  if (!selectedNeuron) return null;

  if (isMinimized) {
    return (
      <div
        data-testid="neural-journey-bar"
        className="absolute bottom-14 left-3 z-10 glass rounded-full border border-purple-500/35 px-3 py-1.5 shadow-xl flex items-center gap-2 text-xs"
      >
        <span className="text-purple-300 font-semibold">🧭</span>
        <span className="font-mono text-[11px] text-gray-100 max-w-[180px] truncate" title={selectedNeuron.node.id}>
          {shortName(selectedNeuron.node.id)}
        </span>
        <span className="text-[10px] text-amber-300 font-mono">↑{upstreamNeighbors.length}</span>
        <span className="text-[10px] text-cyan-300 font-mono">↓{downstreamNeighbors.length}</span>
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          aria-label="Mostrar recorrido neuronal"
          title="Desplegar cuadro de recorrido"
          className="px-2 py-0.5 rounded-full text-[11px] bg-purple-600/35 hover:bg-purple-600/55 text-purple-100 border border-purple-400/40 transition-colors font-medium"
        >
          ▴ Mostrar recorrido
        </button>
        <button
          type="button"
          onClick={onCenterCurrent}
          title="Centrar cámara en la neurona actual"
          className="px-1.5 py-0.5 rounded-full text-[11px] bg-indigo-950/70 hover:bg-indigo-800/60 text-indigo-200 border border-indigo-500/30 transition-colors"
        >
          🎯
        </button>
        <button
          type="button"
          onClick={onResetJourney}
          title="Salir del recorrido (Esc)"
          className="px-1.5 py-0.5 rounded-full text-[11px] bg-slate-900/80 hover:bg-slate-800 text-gray-300 border border-slate-700/60 transition-colors"
        >
          ✕
        </button>
      </div>
    );
  }

  const visibleUp = showAllUp ? upstreamNeighbors : upstreamNeighbors.slice(0, MAX_VISIBLE_HOPS);
  const visibleDown = showAllDown
    ? downstreamNeighbors
    : downstreamNeighbors.slice(0, MAX_VISIBLE_HOPS);

  return (
    <div
      data-testid="neural-journey-bar"
      className="absolute bottom-14 left-3 right-14 z-10 max-w-3xl glass rounded-xl border border-purple-500/30 p-2.5 shadow-2xl space-y-2 text-xs"
    >
      {/* Breadcrumb trail + back/forward controls */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-x-auto">
          <div className="flex items-center rounded-md overflow-hidden border border-indigo-500/25 shrink-0">
            <button
              type="button"
              aria-label="Neurona anterior"
              title="Atrás (Alt+←)"
              disabled={!canGoBack}
              onClick={onBack}
              className="px-2 py-1 text-gray-200 hover:bg-indigo-600/30 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
            >
              ←
            </button>
            <button
              type="button"
              aria-label="Neurona siguiente"
              title="Adelante (Alt+→)"
              disabled={!canGoForward}
              onClick={onForward}
              className="px-2 py-1 text-gray-200 hover:bg-indigo-600/30 border-l border-indigo-500/25 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
            >
              →
            </button>
          </div>

          <span className="text-[10px] uppercase tracking-wider text-purple-300/80 font-semibold shrink-0">
            Ruta:
          </span>

          <div className="flex items-center gap-1 min-w-0">
            {trailIds.map((id, idx) => {
              const isCurrent = idx === historyIndex;
              return (
                <React.Fragment key={`${idx}-${id}`}>
                  {idx > 0 && <span className="text-gray-600 text-[10px]">›</span>}
                  <button
                    type="button"
                    title={id}
                    onClick={() => onJumpToHistoryIndex(idx)}
                    className={`px-2 py-0.5 rounded-md font-mono text-[11px] truncate max-w-[140px] transition-colors ${
                      isCurrent
                        ? 'bg-purple-600/80 text-white font-semibold border border-purple-400/50'
                        : 'bg-slate-900/70 text-gray-300 hover:text-white hover:bg-slate-800 border border-slate-700/60'
                    }`}
                  >
                    <span className="text-[9px] opacity-70 mr-1">{idx + 1}.</span>
                    {shortName(id)}
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setIsMinimized(true)}
            aria-label="Bajar cuadro de recorrido"
            title="Bajar cuadro para ver el mapa completo"
            className="px-2 py-1 rounded-md text-[11px] bg-purple-950/70 hover:bg-purple-800/60 text-purple-200 border border-purple-500/35 transition-colors"
          >
            ▾ Bajar
          </button>
          <button
            type="button"
            onClick={onCenterCurrent}
            title="Centrar cámara en la neurona actual"
            className="px-2 py-1 rounded-md text-[11px] bg-indigo-950/70 hover:bg-indigo-800/60 text-indigo-200 border border-indigo-500/30 transition-colors"
          >
            🎯 Centrar
          </button>
          <button
            type="button"
            onClick={onResetJourney}
            title="Salir del recorrido (Esc)"
            className="px-2 py-1 rounded-md text-[11px] bg-slate-900/80 hover:bg-slate-800 text-gray-300 border border-slate-700/60 transition-colors"
          >
            ✕ Vista general
          </button>
        </div>
      </div>

      {/* Direct neighbor hops: Upstream (left) and Downstream (right) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1.5 border-t border-indigo-500/15">
        <div className="space-y-1">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300/90">
            ↑ Quienes la usan ({upstreamNeighbors.length})
          </div>
          {upstreamNeighbors.length === 0 ? (
            <p className="text-[11px] text-gray-500 italic">Punto de entrada (sin callers)</p>
          ) : (
            <div className="flex flex-wrap gap-1">
              {visibleUp.map((nb) => (
                <button
                  key={nb.id}
                  type="button"
                  title={`Viajar a ${nb.id}`}
                  onClick={() => onHopTo(nb.id)}
                  className="px-2 py-0.5 rounded-md font-mono text-[11px] bg-amber-500/12 hover:bg-amber-500/25 text-amber-200 border border-amber-500/30 transition-colors truncate max-w-[175px]"
                >
                  ← {nb.label}
                  {nb.isCircular ? ' ⟳' : ''}
                </button>
              ))}
              {upstreamNeighbors.length > MAX_VISIBLE_HOPS && (
                <button
                  type="button"
                  onClick={() => setShowAllUp((prev) => !prev)}
                  className="px-1.5 py-0.5 rounded text-[10px] text-amber-300/80 hover:text-amber-200"
                >
                  {showAllUp ? 'menos' : `+${upstreamNeighbors.length - MAX_VISIBLE_HOPS} más`}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="space-y-1">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300/90">
            ↓ A quienes llama ({downstreamNeighbors.length})
          </div>
          {downstreamNeighbors.length === 0 ? (
            <p className="text-[11px] text-gray-500 italic">Módulo hoja (sin dependencias internas)</p>
          ) : (
            <div className="flex flex-wrap gap-1">
              {visibleDown.map((nb) => (
                <button
                  key={nb.id}
                  type="button"
                  title={`Viajar a ${nb.id}`}
                  onClick={() => onHopTo(nb.id)}
                  className="px-2 py-0.5 rounded-md font-mono text-[11px] bg-cyan-500/12 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/30 transition-colors truncate max-w-[175px]"
                >
                  {nb.label} →
                  {nb.isCircular ? ' ⟳' : ''}
                </button>
              ))}
              {downstreamNeighbors.length > MAX_VISIBLE_HOPS && (
                <button
                  type="button"
                  onClick={() => setShowAllDown((prev) => !prev)}
                  className="px-1.5 py-0.5 rounded text-[10px] text-cyan-300/80 hover:text-cyan-200"
                >
                  {showAllDown ? 'menos' : `+${downstreamNeighbors.length - MAX_VISIBLE_HOPS} más`}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

