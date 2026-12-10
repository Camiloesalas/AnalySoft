'use client';

import React from 'react';
import { AnalyzeForm } from '@/components/AnalyzeForm';
import type { ProjectGraph } from '@analysoft/types';

export type ViewMode = 'map' | 'graph' | 'neural' | 'uml' | 'binary';

export function HeaderBar({
  onAnalyze,
  isLoading,
  graph,
  viewMode,
  onViewModeChange,
}: {
  onAnalyze: (projectPath: string) => Promise<void>;
  isLoading: boolean;
  graph: ProjectGraph | null;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
}) {
  return (
    <header className="glass border-b border-indigo-900/30 px-6 py-3 flex items-center gap-4 z-20">
      <div className="flex items-center gap-3 flex-shrink-0">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 via-purple-600 to-cyan-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
          <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18"
            />
          </svg>
        </div>
        <div>
          <h1 className="text-base font-extrabold gradient-text tracking-wide">AnalySoft</h1>
          <p className="text-[10px] text-gray-400 leading-none">Analizador de Arquitectura de Software</p>
        </div>
      </div>

      <div className="flex-1 max-w-2xl mx-auto">
        <AnalyzeForm onAnalyze={onAnalyze} isLoading={isLoading} />
      </div>

      {graph && (
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="glass rounded-lg flex text-xs overflow-hidden border border-indigo-500/20">
            <button
              id="view-architecture-map"
              onClick={() => onViewModeChange('map')}
              className={`px-3 py-2 font-semibold transition-colors flex items-center gap-1.5 ${
                viewMode === 'map' ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              <span>🏗️</span> Mapa de Arquitectura
            </button>
            <button
              id="view-graph-view"
              onClick={() => onViewModeChange('graph')}
              className={`px-3 py-2 font-semibold transition-colors flex items-center gap-1.5 ${
                viewMode === 'graph' ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              <span>🕸️</span> Diagrama de Nodos
            </button>
            <button
              id="view-neural-map"
              onClick={() => onViewModeChange('neural')}
              className={`px-3 py-2 font-semibold transition-colors flex items-center gap-1.5 ${
                viewMode === 'neural' ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              <span>🧠</span> Mapa Neuronal
            </button>
            <button
              id="view-uml-diagram"
              onClick={() => onViewModeChange('uml')}
              className={`px-3 py-2 font-semibold transition-colors flex items-center gap-1.5 ${
                viewMode === 'uml' ? 'bg-cyan-600 text-white' : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              <span>📐</span> UML
            </button>
            {graph.binaryAudit && (
              <button
                id="view-binary-audit"
                onClick={() => onViewModeChange('binary')}
                className={`px-3 py-2 font-semibold transition-colors flex items-center gap-1.5 ${
                  viewMode === 'binary' ? 'bg-amber-600 text-white' : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                <span>🛡️</span> Auditoría Binaria
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
