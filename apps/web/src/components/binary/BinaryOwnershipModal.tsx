'use client';

import React, { useState } from 'react';
import type { BinaryAuditMode } from '@analysoft/types';

interface BinaryOwnershipModalProps {
  binaryPath: string;
  onCancel: () => void;
  onConfirm: (mode: BinaryAuditMode) => void;
}

export function BinaryOwnershipModal({
  binaryPath,
  onCancel,
  onConfirm,
}: BinaryOwnershipModalProps) {
  const [mode, setMode] = useState<BinaryAuditMode>('audit');
  const [confirmed, setConfirmed] = useState(false);

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="glass max-w-lg w-full rounded-2xl border border-indigo-500/30 p-6 space-y-5 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-lg shrink-0">
            🛡️
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-white">Análisis de Ejecutable Local</h2>
            <p className="text-xs text-gray-400 truncate mt-0.5">{binaryPath}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <button
            type="button"
            onClick={() => setMode('audit')}
            className={`p-3 rounded-xl border text-left transition-all ${
              mode === 'audit'
                ? 'border-indigo-500 bg-indigo-500/15 text-white'
                : 'border-gray-800 bg-gray-900/50 text-gray-400 hover:text-gray-200'
            }`}
          >
            <div className="font-semibold">🛡️ Auditar mi ejecutable</div>
            <p className="text-[11px] text-gray-400 mt-1">
              Evalúa riesgo de clonación en sandbox temporal sin escribir nada en tu disco.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setMode('recover')}
            className={`p-3 rounded-xl border text-left transition-all ${
              mode === 'recover'
                ? 'border-cyan-500 bg-cyan-500/15 text-white'
                : 'border-gray-800 bg-gray-900/50 text-gray-400 hover:text-gray-200'
            }`}
          >
            <div className="font-semibold">📦 Recuperar proyecto</div>
            <p className="text-[11px] text-gray-400 mt-1">
              Analiza la estructura en memoria y te permite descargar la raíz en .zip solo si tú lo decides.
            </p>
          </button>
        </div>

        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-[11px] text-amber-200 leading-relaxed">
          Esta herramienta está diseñada exclusivamente para auditar software propio, recuperar proyectos
          cuyo código fuente perdiste o analizar binarios con autorización explícita del titular. No incluye
          funciones para evadir licencias ni mecanismos anticopia.
        </div>

        <label className="flex items-start gap-2.5 text-xs text-gray-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="mt-0.5 accent-indigo-500"
          />
          <span>
            Confirmo que soy titular del software o cuento con autorización expresa para realizar este análisis estático.
          </span>
        </label>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg text-xs text-gray-400 hover:text-white border border-gray-800"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!confirmed}
            onClick={() => onConfirm(mode)}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Iniciar Auditoría
          </button>
        </div>
      </div>
    </div>
  );
}

