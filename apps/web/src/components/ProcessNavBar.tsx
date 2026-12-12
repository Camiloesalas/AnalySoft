'use client';

import React, { useMemo, useState } from 'react';
import type { ProjectProcess } from '@analysoft/core';

interface ProcessNavBarProps {
  processes: readonly ProjectProcess[];
  selectedProcessId: string | null;
  onSelectProcess: (processId: string | null) => void;
  totalFilesCount: number;
}

function healthDotColor(score: number): string {
  if (score >= 80) return 'bg-emerald-400';
  if (score >= 50) return 'bg-amber-400';
  return 'bg-rose-400';
}

export function ProcessNavBar({
  processes,
  selectedProcessId,
  onSelectProcess,
  totalFilesCount,
}: ProcessNavBarProps) {
  const [query, setQuery] = useState('');

  const filteredProcesses = useMemo(() => {
    const q = processes.length > 6 ? query.trim().toLowerCase() : '';
    if (!q) return processes;
    return processes.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        String(p.index) === q,
    );
  }, [processes, query]);

  const activeProcess = useMemo(
    () => (selectedProcessId ? (processes.find((p) => p.id === selectedProcessId) ?? null) : null),
    [processes, selectedProcessId],
  );

  if (processes.length === 0) return null;

  return (
    <nav
      aria-label="Procesos del proyecto"
      data-testid="process-navbar"
      className="glass border-b border-indigo-900/30 px-4 py-1.5 flex items-center gap-2 z-10 overflow-hidden"
    >
      <div className="flex items-center gap-1.5 shrink-0 pr-1 border-r border-indigo-900/40">
        <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-300">
          ⚡ Procesos
        </span>
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-950/80 text-indigo-300 border border-indigo-800/40">
          {processes.length}
        </span>
      </div>

      <button
        type="button"
        onClick={() => onSelectProcess(null)}
        className={`shrink-0 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors border ${
          selectedProcessId === null
            ? 'bg-indigo-600 text-white border-indigo-400/50 shadow-sm'
            : 'bg-slate-900/70 text-gray-300 hover:text-white hover:bg-slate-800 border-slate-700/60'
        }`}
      >
        Todos ({totalFilesCount})
      </button>

      <div className="flex items-center gap-1.5 overflow-x-auto flex-1 min-w-0 py-0.5">
        {filteredProcesses.map((proc) => {
          const isSelected = proc.id === selectedProcessId;
          return (
            <button
              key={proc.id}
              type="button"
              onClick={() => onSelectProcess(isSelected ? null : proc.id)}
              title={`${proc.index}. ${proc.name} · ${proc.fileCount} archivos · ${proc.edgeCount} conexiones · Salud ${proc.healthScore}/100`}
              className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs transition-colors border ${
                isSelected
                  ? 'bg-cyan-600/90 text-white font-semibold border-cyan-400/60 shadow-sm shadow-cyan-500/20'
                  : 'bg-slate-900/60 text-gray-300 hover:text-white hover:bg-slate-800/80 border-slate-800'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${healthDotColor(proc.healthScore)}`} />
              <span className="font-mono text-[10px] opacity-75">{proc.index}.</span>
              <span className="whitespace-nowrap">{proc.name}</span>
              <span className="text-[10px] font-mono opacity-70">({proc.fileCount})</span>
              {proc.hasCycles && (
                <span className="text-[10px] text-rose-300" title="Contiene dependencias circulares">
                  ⟳
                </span>
              )}
            </button>
          );
        })}

        {filteredProcesses.length === 0 && (
          <span className="text-[11px] text-gray-500 italic px-2">
            Sin procesos que coincidan con &quot;{query}&quot;
          </span>
        )}
      </div>

      {processes.length > 6 && (
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar proceso..."
          aria-label="Buscar proceso"
          className="w-36 shrink-0 px-2 py-1 text-[11px] rounded-md bg-slate-900/80 border border-slate-700/70 text-gray-200 placeholder-gray-500 focus:outline-none focus:border-cyan-500/70"
        />
      )}

      {activeProcess && (
        <div className="hidden lg:flex items-center gap-2 shrink-0 pl-2 border-l border-indigo-900/40 text-[11px]">
          <span className="text-cyan-300 font-medium whitespace-nowrap">
            Salud {activeProcess.healthScore}/100
          </span>
          <button
            type="button"
            onClick={() => onSelectProcess(null)}
            className="px-2 py-0.5 rounded bg-slate-900/80 hover:bg-slate-800 text-gray-300 border border-slate-700/60 transition-colors"
          >
            ✕ Ver todo
          </button>
        </div>
      )}
    </nav>
  );
}

