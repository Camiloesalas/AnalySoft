'use client';

import React from 'react';
import type { UmlDiagramType, UmlScopeMode } from '@analysoft/core';

export type UmlPaneLayout = 'diagram' | 'split' | 'code';

interface UmlToolbarProps {
  diagramType: UmlDiagramType;
  scopeMode: UmlScopeMode;
  packageFilter: string;
  availableGroups: string[];
  paneLayout: UmlPaneLayout;
  zoom: number;
  onDiagramTypeChange: (t: UmlDiagramType) => void;
  onScopeModeChange: (s: UmlScopeMode) => void;
  onPackageFilterChange: (pkg: string) => void;
  onPaneLayoutChange: (p: UmlPaneLayout) => void;
  onZoomChange: (delta: number) => void;
  onExportPlantUml: () => void;
  onExportSvg: () => void;
}

const DIAGRAM_TABS: ReadonlyArray<readonly [UmlDiagramType, string]> = [
  ['component', '📦 Componentes'],
  ['class', '🧱 Clases'],
  ['sequence', '🔁 Secuencia'],
];

const SCOPE_TABS: ReadonlyArray<readonly [UmlScopeMode, string]> = [
  ['macro', '🌐 Macro'],
  ['package', '📁 Paquete'],
  ['focus', '🎯 Foco'],
];

const LAYOUT_TABS: ReadonlyArray<readonly [UmlPaneLayout, string]> = [
  ['diagram', '👁️ Diagrama'],
  ['split', '⚡ Dividido'],
  ['code', '📝 Código'],
];

export function UmlToolbar({
  diagramType,
  scopeMode,
  packageFilter,
  availableGroups,
  paneLayout,
  zoom,
  onDiagramTypeChange,
  onScopeModeChange,
  onPackageFilterChange,
  onPaneLayoutChange,
  onZoomChange,
  onExportPlantUml,
  onExportSvg,
}: UmlToolbarProps) {
  return (
    <div className="px-4 py-2.5 border-b border-indigo-500/20 glass flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg overflow-hidden border border-slate-700">
          {DIAGRAM_TABS.map(([type, label]) => (
            <button
              key={type}
              type="button"
              onClick={() => onDiagramTypeChange(type)}
              className={`px-2.5 py-1.5 font-semibold transition-colors ${
                diagramType === type ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-gray-400 hover:text-gray-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex rounded-lg overflow-hidden border border-slate-700">
          {SCOPE_TABS.map(([scope, label]) => (
            <button
              key={scope}
              type="button"
              onClick={() => onScopeModeChange(scope)}
              className={`px-2.5 py-1.5 font-medium transition-colors ${
                scopeMode === scope ? 'bg-cyan-600 text-white' : 'bg-slate-900 text-gray-400 hover:text-gray-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {scopeMode === 'package' && availableGroups.length > 0 && (
          <select
            aria-label="Filtrar paquete UML"
            value={packageFilter || availableGroups[0]}
            onChange={(e) => onPackageFilterChange(e.target.value)}
            className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-gray-200 max-w-[190px]"
          >
            {availableGroups.map((grp) => (
              <option key={grp} value={grp}>
                {grp}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg overflow-hidden border border-slate-700">
          {LAYOUT_TABS.map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => onPaneLayoutChange(mode)}
              className={`px-2 py-1.5 font-medium transition-colors ${
                paneLayout === mode ? 'bg-slate-700 text-white' : 'bg-slate-900 text-gray-400 hover:text-gray-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {paneLayout !== 'code' && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onZoomChange(-0.15)}
              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-gray-200"
            >
              −
            </button>
            <span className="text-[11px] font-mono text-gray-400 w-10 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => onZoomChange(0.15)}
              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-gray-200"
            >
              +
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onExportPlantUml}
          className="px-2.5 py-1.5 rounded-lg bg-indigo-600/25 hover:bg-indigo-600/40 border border-indigo-500/40 text-indigo-200 font-semibold transition-colors"
        >
          ⬇️ .puml
        </button>
        {paneLayout !== 'code' && (
          <button
            type="button"
            onClick={onExportSvg}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-200 font-semibold transition-colors"
          >
            🖼️ SVG
          </button>
        )}
      </div>
    </div>
  );
}

