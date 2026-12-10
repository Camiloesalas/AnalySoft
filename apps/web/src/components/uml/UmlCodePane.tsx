'use client';

import React, { useEffect, useRef, useState } from 'react';
import { downloadTextFile } from '@/components/binary/download-report';

interface UmlCodePaneProps {
  projectName: string;
  plantUmlCode: string;
  mermaidCode: string;
}

export function UmlCodePane({ projectName, plantUmlCode, mermaidCode }: UmlCodePaneProps) {
  const [format, setFormat] = useState<'puml' | 'mmd'>('puml');
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const activeCode = format === 'puml' ? plantUmlCode : mermaidCode;
  const safeBase = projectName.replace(/[^A-Za-z0-9._-]/g, '_') || 'project';

  const scheduleReset = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopyState('idle'), 1800);
  };

  const handleCopy = async () => {
    if (!navigator.clipboard?.writeText) {
      setCopyState('failed');
      scheduleReset();
      return;
    }
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
    scheduleReset();
  };

  const handleDownload = () => {
    const ext = format === 'puml' ? 'puml' : 'mmd';
    downloadTextFile(`${safeBase}-uml.${ext}`, activeCode, 'text/plain;charset=utf-8');
  };

  const copyLabel =
    copyState === 'copied' ? '✅ Copiado' : copyState === 'failed' ? '⚠️ Error al copiar' : '📋 Copiar';

  return (
    <div className="h-full flex flex-col bg-[#060b17] border-l border-indigo-500/20">
      <div className="px-3 py-2 border-b border-indigo-500/20 flex items-center justify-between gap-2 text-xs">
        <div className="flex rounded-lg overflow-hidden border border-slate-700">
          <button
            type="button"
            onClick={() => setFormat('puml')}
            className={`px-2.5 py-1 font-semibold transition-colors ${
              format === 'puml' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-gray-400 hover:text-gray-200'
            }`}
          >
            PlantUML (.puml)
          </button>
          <button
            type="button"
            onClick={() => setFormat('mmd')}
            className={`px-2.5 py-1 font-semibold transition-colors ${
              format === 'mmd' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-gray-400 hover:text-gray-200'
            }`}
          >
            Mermaid (.mmd)
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-gray-200 transition-colors"
          >
            {copyLabel}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="px-2.5 py-1 rounded-lg bg-indigo-600/25 hover:bg-indigo-600/40 border border-indigo-500/40 text-[11px] text-indigo-200 transition-colors"
          >
            ⬇️ Descargar .{format}
          </button>
        </div>
      </div>

      <pre className="flex-1 overflow-auto p-3.5 text-[11px] font-mono text-indigo-100/90 leading-relaxed whitespace-pre">
        {activeCode}
      </pre>
    </div>
  );
}

