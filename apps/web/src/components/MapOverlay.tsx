'use client';

import React, { useState } from 'react';

export function MapControls({
  nodeCount,
  scale,
  hasCollapsedFolders,
  onZoomIn,
  onZoomOut,
  onFocusRoot,
  onFitAll,
  onExpandAll,
  onCollapseAll,
}: {
  nodeCount: number;
  scale: number;
  hasCollapsedFolders?: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFocusRoot: () => void;
  onFitAll: () => void;
  onExpandAll?: () => void;
  onCollapseAll?: () => void;
}) {
  return (
    <div className="absolute top-3 left-3 z-20 flex items-center gap-2 flex-wrap pointer-events-auto">
      <div className="glass rounded-lg px-3 py-1.5 text-xs text-gray-400 border border-indigo-900/30">
        🏗️ <span className="font-semibold text-gray-200">Mapa de Arquitectura</span>
        <span className="ml-2 text-gray-500">· {nodeCount} componentes</span>
      </div>

      <button
        type="button"
        onClick={onFocusRoot}
        title="Centrar vista en la carpeta raíz"
        className="glass rounded-lg px-2.5 py-1.5 text-xs text-indigo-200 hover:text-white border border-indigo-500/30 hover:bg-indigo-600/25 transition-colors font-medium"
      >
        🏠 Ir a raíz
      </button>

      {onExpandAll && onCollapseAll && (
        <div className="glass rounded-lg flex text-xs overflow-hidden border border-indigo-900/30">
          <button
            type="button"
            onClick={onExpandAll}
            title="Expandir todas las carpetas"
            className={`px-2.5 py-1.5 transition-colors ${
              !hasCollapsedFolders ? 'text-indigo-300 bg-indigo-500/15' : 'text-gray-300 hover:text-white'
            }`}
          >
            📂 Expandir
          </button>
          <button
            type="button"
            onClick={onCollapseAll}
            title="Compactar carpetas secundarias"
            className={`px-2.5 py-1.5 transition-colors border-l border-gray-800 ${
              hasCollapsedFolders ? 'text-indigo-300 bg-indigo-500/15' : 'text-gray-300 hover:text-white'
            }`}
          >
            📁 Compactar
          </button>
        </div>
      )}

      <div className="glass rounded-lg flex text-xs overflow-hidden border border-indigo-900/30">
        <button
          type="button"
          title="Acercar"
          className="px-2.5 py-1.5 text-gray-300 hover:text-white transition-colors"
          onClick={onZoomIn}
        >
          +
        </button>
        <span className="px-2 py-1.5 text-gray-400 text-[10px] min-w-[40px] text-center font-mono select-none">
          {Math.round(scale * 100)}%
        </span>
        <button
          type="button"
          title="Alejar"
          className="px-2.5 py-1.5 text-gray-300 hover:text-white transition-colors"
          onClick={onZoomOut}
        >
          −
        </button>
        <button
          type="button"
          title="Ajustar todo el mapa a la pantalla"
          className="px-2.5 py-1.5 text-gray-300 hover:text-white transition-colors border-l border-gray-800"
          onClick={onFitAll}
        >
          ⊡
        </button>
      </div>
    </div>
  );
}

export function MapLegend() {
  const [collapsed, setCollapsed] = useState(false);

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        className="absolute bottom-4 left-4 z-20 glass rounded-lg px-3 py-1.5 text-[11px] text-gray-300 hover:text-white border border-indigo-900/30 transition-colors"
      >
        ▴ Leyenda
      </button>
    );
  }

  return (
    <div className="absolute bottom-4 left-4 z-20 glass rounded-xl p-3 text-xs border border-indigo-900/30 space-y-1.5">
      <div className="flex items-center justify-between gap-4">
        <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">
          Leyenda (clic en carpeta para expandir)
        </span>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          title="Ocultar leyenda"
          className="text-[11px] text-gray-400 hover:text-white px-1"
        >
          ▾
        </button>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[10px] text-gray-300">
        <span>🏠 Carpeta Raíz</span>
        <span>⚡ Controlador API</span>
        <span>⚙️ Servicio Lógico</span>
        <span>🗄️ Base de Datos</span>
        <span>🎨 Interfaz UI</span>
        <span>🛡️ Guard / Security</span>
        <span>📂 Carpeta</span>
        <span>📄 Código Fuente</span>
      </div>
      <div className="flex gap-2 pt-1 border-t border-gray-800 text-[10px]">
        <span className="text-emerald-400 font-semibold">🟢 Sano</span>
        <span className="text-amber-400 font-semibold">🟡 Riesgo</span>
        <span className="text-rose-400 font-semibold">🔴 Crítico</span>
      </div>
    </div>
  );
}
