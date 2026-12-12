'use client';

import React from 'react';
import type { GraphNode, ProjectGraph } from '@analysoft/types';
import { NodeAdvisorSection } from '@/components/advisor/NodeAdvisorSection';
import { getRoleMeta } from '@/lib/icons';

interface NodeDetailPanelProps {
  node: GraphNode;
  graph: ProjectGraph;
  onSelectNode?: (node: GraphNode) => void;
  onHide?: () => void;
  onClose: () => void;
}

function ScoreBar({ score }: { score: number }) {
  const color = score >= 80 ? '#10b981' : score >= 50 ? '#f59e0b' : '#ef4444';
  const label = score >= 80 ? 'Excelente' : score >= 50 ? 'Atención' : 'Crítico';
  return (
    <div>
      <div className="flex justify-between items-center mb-1.5">
        <span className="text-[10px] text-gray-500 uppercase tracking-wider">Puntaje de Salud</span>
        <span className="text-sm font-bold" style={{ color }}>{score} / 100 — {label}</span>
      </div>
      <div className="h-2.5 bg-gray-800 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700"
          style={{ width: `${score}%`, background: color }} />
      </div>
    </div>
  );
}

function MetricRow({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-gray-800/50">
      <div className="pr-2">
        <span className="text-xs text-gray-300">{label}</span>
        {sub && <p className="text-[9px] text-gray-500">{sub}</p>}
      </div>
      <span className="text-sm font-mono font-semibold text-gray-100 shrink-0">{value}</span>
    </div>
  );
}

export function NodeDetailPanel({ node, graph, onSelectNode, onHide, onClose }: NodeDetailPanelProps) {
  const meta = getRoleMeta(node.frameworkRole);
  const inCycle = node.metrics.cycleLength > 1;
  const prodDeps = node.metrics.productionDependents ?? node.metrics.fanIn;
  const testDeps = node.metrics.testDependents ?? 0;
  const isFallbackDensity = node.metrics.ccMeasurementMode === 'fallback-density';
  const maxFnCC = node.metrics.maxFunctionCC ?? node.metrics.cyclomaticComplexity;
  const totalFileCC = node.metrics.totalFileCC ?? node.metrics.cyclomaticComplexity;
  const fnCount = node.metrics.functionCount;
  const highFnCount = node.metrics.highComplexityFunctionsCount ?? 0;

  const ccSubLabel = isFallbackDensity
    ? `Modo densidad proporcional (${totalFileCC} CC total en ${node.loc} LOC)`
    : fnCount !== undefined && fnCount > 0
      ? `Prom. ${node.metrics.avgFunctionCC ?? maxFnCC} · ${fnCount} fn · ${highFnCount} con CC > 15 · Total archivo: ${totalFileCC}`
      : `Sano <= 15 · Riesgo 16–25 · Crítico > 25`;

  return (
    <div className="p-4 space-y-5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <h2 className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">Archivo de Componente</h2>
          <p className="text-sm font-mono font-bold text-gray-100 break-all leading-relaxed">{node.id}</p>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          {onHide && (
            <button
              id="node-detail-hide"
              type="button"
              onClick={onHide}
              aria-label="Guardar panel sin deseleccionar"
              title="Guardar panel (mantener neurona seleccionada)"
              className="h-7 px-2 rounded-lg hover:bg-indigo-900/50 flex items-center justify-center transition-colors text-indigo-300 hover:text-white border border-indigo-500/25 text-xs font-semibold"
            >
              »
            </button>
          )}
          <button
            id="node-detail-close"
            type="button"
            onClick={onClose}
            aria-label="Cerrar y deseleccionar"
            title="Cerrar y quitar selección"
            className="w-7 h-7 rounded-lg hover:bg-gray-800 flex items-center justify-center transition-colors text-gray-400 hover:text-white"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold border ${meta.badgeColor}`}>
          {meta.displayName}
        </span>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-950/60 text-indigo-300 border border-indigo-800/40">
          {meta.category}
        </span>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-gray-800 text-gray-300 border border-gray-700">
          Capa: {node.layer ?? 'Transversal'}
        </span>
        {inCycle && (
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/15 text-red-400 border border-red-500/30">
            ⚠️ Dependencia Circular ({node.metrics.cycleLength} archivos)
          </span>
        )}
      </div>

      <ScoreBar score={node.healthScore} />

      <NodeAdvisorSection node={node} graph={graph} onSelectNode={onSelectNode} />

      <div>
        <h3 className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">Métricas de Código</h3>
        <MetricRow
          label="Líneas de Código (LOC)"
          value={node.loc}
          sub={
            node.testLoc && node.testLoc > 0
              ? `Producción (${node.testLoc} líneas de tests inline excluidas)`
              : undefined
          }
        />
        <MetricRow
          label="Dependientes (Producción)"
          value={prodDeps}
          sub={
            testDeps > 0
              ? `+ ${testDeps} archivo(s) de test (excluidos de God Object)`
              : 'Módulos de producción únicos que importan este archivo'
          }
        />
        <MetricRow
          label="Fan-out (Dependencias salientes)"
          value={node.metrics.fanOut}
          sub="Cuántos módulos importa este componente"
        />
        <MetricRow
          label={isFallbackDensity ? 'Complejidad (Densidad)' : 'Max CC por función'}
          value={isFallbackDensity ? totalFileCC : maxFnCC}
          sub={ccSubLabel}
        />
        <MetricRow
          label="Longitud de Ciclo"
          value={node.metrics.cycleLength === 1 ? 'Ninguno' : `${node.metrics.cycleLength} archivos`}
          sub="Tamaño del grupo de dependencia circular"
        />
      </div>

      {node.exports.length > 0 && (
        <div>
          <h3 className="text-[10px] text-gray-500 uppercase tracking-wider mb-2">Símbolos Exportados ({node.exports.length})</h3>
          <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
            {node.exports.map((exp) => (
              <span key={exp} className="text-[10px] px-2 py-0.5 rounded bg-gray-900 border border-gray-800 text-gray-300 font-mono">
                {exp}
              </span>
            ))}
          </div>
        </div>
      )}

      {node.packageScope && (
        <div>
          <h3 className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">Ámbito de Paquete</h3>
          <p className="text-[10px] text-gray-400 font-mono break-all bg-gray-900/60 p-2 rounded-lg">{node.packageScope}</p>
        </div>
      )}
    </div>
  );
}
