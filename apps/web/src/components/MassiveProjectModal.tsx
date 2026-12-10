'use client';

import React from 'react';

interface MassiveProjectModalProps {
  isOpen: boolean;
  fileCount: number;
  threshold: number;
  message: string;
  onClose: () => void;
}

export function MassiveProjectModal({
  isOpen,
  fileCount,
  threshold,
  message,
  onClose,
}: MassiveProjectModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-lg overflow-hidden glass rounded-2xl border border-amber-500/30 p-7 shadow-2xl">
        <button
          id="close-massive-modal-btn"
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors p-1"
          aria-label="Cerrar"
        >
          ✕
        </button>

        <div className="flex justify-center mb-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-semibold uppercase tracking-wider">
            <span>⚡</span>
            <span>Proyecto de Gran Escala</span>
          </div>
        </div>

        <h2 className="text-xl font-black text-center text-white mb-3">
          Límite Local de Archivos Alcanzado
        </h2>

        <div className="flex justify-center mb-4">
          <div className="bg-indigo-950/60 border border-indigo-500/20 px-3 py-1 rounded-lg text-xs text-indigo-300 font-mono">
            Archivos detectados: <span className="text-amber-400 font-bold">{fileCount.toLocaleString()}</span> &gt; Umbral ({threshold.toLocaleString()})
          </div>
        </div>

        <p className="text-gray-300 text-xs text-center leading-relaxed mb-5">
          {message}
        </p>

        <div className="rounded-xl bg-gray-900/70 border border-gray-800 p-3.5 text-[11px] text-gray-300 space-y-2 font-mono mb-5">
          <div className="text-indigo-300 font-sans font-semibold text-xs">
            Opciones 100% locales:
          </div>
          <div>1. Crea un <span className="text-emerald-300">.analyzerrc.json</span> en tu proyecto con carpetas a ignorar.</div>
          <div>2. Aumenta <span className="text-amber-300">MASSIVE_PROJECT_THRESHOLD</span> en <span className="text-cyan-300">apps/api/.env</span>.</div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition-colors"
        >
          Entendido
        </button>
      </div>
    </div>
  );
}
