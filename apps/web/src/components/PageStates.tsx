'use client';

import React from 'react';
import type { GraphNode, ProjectGraph } from '@analysoft/types';
import { FileTree } from '@/components/FileTree';
import { MetricsPanel } from '@/components/MetricsPanel';

export function LeftSidebar({
  graph,
  leftTab,
  onTabChange,
  selectedNodeId,
  onSelectNode,
  onCollapse,
}: {
  graph: ProjectGraph;
  leftTab: 'metrics' | 'tree';
  onTabChange: (tab: 'metrics' | 'tree') => void;
  selectedNodeId: string | null;
  onSelectNode: (node: GraphNode | null) => void;
  onCollapse?: () => void;
}) {
  return (
    <aside className="w-72 glass border-r border-indigo-900/20 flex flex-col overflow-hidden flex-shrink-0 z-10">
      <div className="flex items-center border-b border-indigo-900/30 text-xs">
        <button
          id="tab-metrics"
          type="button"
          onClick={() => onTabChange('metrics')}
          className={`flex-1 py-2.5 px-3 font-semibold transition-colors flex items-center justify-center gap-1.5 ${
            leftTab === 'metrics'
              ? 'border-b-2 border-indigo-500 text-indigo-400 bg-indigo-500/10'
              : 'text-gray-400 hover:text-gray-200'
          }`}
        >
          <span>📊</span> Métricas
        </button>
        <button
          id="tab-tree"
          type="button"
          onClick={() => onTabChange('tree')}
          className={`flex-1 py-2.5 px-3 font-semibold transition-colors flex items-center justify-center gap-1.5 ${
            leftTab === 'tree'
              ? 'border-b-2 border-indigo-500 text-indigo-400 bg-indigo-500/10'
              : 'text-gray-400 hover:text-gray-200'
          }`}
        >
          <span>📁</span> Estructura
        </button>
        {onCollapse && (
          <button
            id="left-sidebar-collapse"
            type="button"
            onClick={onCollapse}
            aria-label="Ocultar panel de salud y sugerencias"
            title="Guardar panel para ampliar la vista central"
            className="px-2.5 py-2.5 text-indigo-300 hover:text-white hover:bg-indigo-900/40 border-l border-indigo-900/30 transition-colors font-bold"
          >
            «
          </button>
        )}
      </div>
      <div className="flex-1 overflow-y-auto">
        {leftTab === 'metrics' ? (
          <MetricsPanel graph={graph} onSelectNode={onSelectNode} />
        ) : (
          <FileTree
            nodes={graph.nodes}
            projectFiles={graph.projectFiles}
            selectedNodeId={selectedNodeId}
            onSelectNode={onSelectNode}
          />
        )}
      </div>
    </aside>
  );
}

export function LandingHero() {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-8 p-10">
      <div className="relative">
        <div className="absolute inset-0 bg-gradient-radial from-indigo-500/8 to-transparent rounded-full blur-3xl scale-150" />
        <svg width="240" height="200" viewBox="0 0 240 200" className="relative opacity-70">
          <rect x="90" y="10" width="60" height="44" rx="8" fill="#1e1b4b" stroke="#6366f1" strokeWidth="1.5" className="hero-node-pulse" />
          <text x="120" y="28" textAnchor="middle" fontSize="14" fill="#6366f1">🏗️</text>
          <text x="120" y="44" textAnchor="middle" fontSize="7" fill="#a5b4fc">Proyecto</text>
          <line x1="120" y1="54" x2="120" y2="70" stroke="#4b5563" strokeWidth="1.5" />
          <line x1="40" y1="70" x2="200" y2="70" stroke="#4b5563" strokeWidth="1.5" />
          <line x1="40" y1="70" x2="40" y2="86" stroke="#4b5563" strokeWidth="1.5" />
          <line x1="120" y1="70" x2="120" y2="86" stroke="#4b5563" strokeWidth="1.5" />
          <line x1="200" y1="70" x2="200" y2="86" stroke="#4b5563" strokeWidth="1.5" />
          {[
            { x: 10, color: '#10b981', icon: '⚡', label: 'API', delay: '0s' },
            { x: 90, color: '#f59e0b', icon: '⚙️', label: 'Service', delay: '0.6s' },
            { x: 170, color: '#8b5cf6', icon: '🎨', label: 'UI', delay: '1.2s' },
          ].map(({ x, color, icon, label, delay }) => (
            <g key={label}>
              <rect x={x} y={86} width={60} height={44} rx="7" fill="#0f172a" stroke={color} strokeWidth="1.5" className="hero-node-pulse" style={{ animationDelay: delay }} />
              <text x={x + 30} y={104} textAnchor="middle" fontSize="12" fill={color}>{icon}</text>
              <text x={x + 30} y={118} textAnchor="middle" fontSize="7" fill="#cbd5e1">{label}</text>
              <line x1={x + 30} y1={130} x2={x + 30} y2={144} stroke="#374151" strokeWidth="1.5" />
              <rect x={x + 5} y={144} width={50} height={38} rx="6" fill="#0a1120" stroke="#374151" strokeWidth="1" className="hero-node-pulse" style={{ animationDelay: `${parseFloat(delay) + 0.3}s` }} />
              <text x={x + 30} y={159} textAnchor="middle" fontSize="9" fill="#94a3b8">📄</text>
              <text x={x + 30} y={173} textAnchor="middle" fontSize="6" fill="#64748b">archivo.ts</text>
            </g>
          ))}
        </svg>
      </div>

      <div className="text-center max-w-md">
        <h2 className="text-3xl font-bold gradient-text mb-3">Mapa de Arquitectura del Software</h2>
        <p className="text-gray-400 text-sm leading-relaxed">
          Ingresa la ruta de cualquier proyecto o ejecutable (.exe / .asar) para generar su mapa neuronal, diagramas e informe de riesgo de clonación.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-4 max-w-lg w-full">
        {[
          { icon: '🧠', label: 'Mapa Neuronal', desc: 'Sinapsis y propagación de impacto' },
          { icon: '🏗️', label: 'Árbol y Nodos', desc: 'Arquitectura · Dependencias · Salud' },
          { icon: '🛡️', label: 'Auditoría Binaria', desc: 'Riesgo de clonación (.exe / .asar)' },
        ].map((f) => (
          <div key={f.label} className="glass rounded-xl p-4 text-center hover:border-indigo-500/30 transition-colors border border-transparent">
            <div className="text-2xl mb-2">{f.icon}</div>
            <div className="text-xs font-semibold text-gray-200 mb-1">{f.label}</div>
            <div className="text-[10px] text-gray-500">{f.desc}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LoadingState() {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-6">
      <div className="relative w-16 h-16">
        <div className="absolute inset-0 rounded-full border-2 border-indigo-500/20" />
        <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-indigo-500 animate-spin" />
        <div className="absolute inset-3 rounded-full border-2 border-transparent border-t-violet-400 animate-spin" style={{ animationDirection: 'reverse', animationDuration: '0.8s' }} />
      </div>
      <div className="text-center">
        <p className="text-gray-200 font-medium">Analizando arquitectura y dependencias...</p>
        <p className="text-gray-500 text-sm mt-1">Procesando módulos, métricas y hallazgos de seguridad</p>
      </div>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-4 p-8">
      <div className="w-14 h-14 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center">
        <svg className="w-7 h-7 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
        </svg>
      </div>
      <div className="text-center max-w-md">
        <p className="text-red-400 font-medium mb-2">Error en el Análisis</p>
        <p className="text-gray-500 text-sm font-mono bg-gray-900/50 rounded-lg px-4 py-2 break-all">{message}</p>
      </div>
      <button
        id="retry-btn"
        onClick={onRetry}
        className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-medium transition-colors"
      >
        Reintentar
      </button>
    </div>
  );
}
