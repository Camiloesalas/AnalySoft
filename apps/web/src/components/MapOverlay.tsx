'use client';

import React from 'react';

export function MapControls({
  nodeCount,
  scale,
  onZoomIn,
  onZoomOut,
  onReset,
}: {
  nodeCount: number;
  scale: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
}) {
  return (
    <div className="absolute top-3 left-3 z-20 flex items-center gap-2 pointer-events-auto">
      <div className="glass rounded-lg px-3 py-1.5 text-xs text-gray-400 border border-indigo-900/30">
        🏗️ <span className="font-semibold text-gray-200">Mapa de Arquitectura</span>
        <span className="ml-2 text-gray-500">· {nodeCount} componentes</span>
      </div>
      <div className="glass rounded-lg flex text-xs overflow-hidden">
        <button
          className="px-2.5 py-1.5 text-gray-300 hover:text-white transition-colors"
          onClick={onZoomIn}
        >
          +
        </button>
        <button className="px-2 py-1.5 text-gray-500 text-[10px] min-w-[36px] text-center">
          {Math.round(scale * 100)}%
        </button>
        <button
          className="px-2.5 py-1.5 text-gray-300 hover:text-white transition-colors"
          onClick={onZoomOut}
        >
          −
        </button>
        <button
          className="px-2.5 py-1.5 text-gray-300 hover:text-white transition-colors border-l border-gray-800"
          onClick={onReset}
        >
          ⊡
        </button>
      </div>
    </div>
  );
}

export function MapLegend() {
  return (
    <div className="absolute bottom-4 left-4 z-20 glass rounded-xl p-3 text-xs border border-indigo-900/30 space-y-1.5">
      <div className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Leyenda de Iconos de Componente</div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[10px] text-gray-300">
        <span>🗄️ Base de Datos</span>
        <span>⚡ Controlador API</span>
        <span>⚙️ Servicio Lógico</span>
        <span>🎨 Interfaz UI</span>
        <span>🛡️ Guard / Security</span>
        <span>📦 Módulo</span>
        <span>📁 Directorio</span>
        <span>📄 Código Fuente</span>
      </div>
      <div className="flex gap-2 pt-1 border-t border-gray-800 text-[10px]">
        <span className="text-emerald-400 font-semibold">🟢 Borde Verde: Sano</span>
        <span className="text-amber-400 font-semibold">🟡 Borde Amarillo: Riesgo</span>
        <span className="text-rose-400 font-semibold">🔴 Borde Rojo: Crítico</span>
      </div>
    </div>
  );
}
