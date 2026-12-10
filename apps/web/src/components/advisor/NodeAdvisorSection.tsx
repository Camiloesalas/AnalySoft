'use client';

import React, { useMemo } from 'react';
import { diagnoseNode, type ConnectionImpact, type HealthVerdict } from '@analysoft/core';
import type { GraphNode, ProjectGraph } from '@analysoft/types';

interface NodeAdvisorSectionProps {
  node: GraphNode;
  graph: ProjectGraph;
  onSelectNode?: (node: GraphNode) => void;
}

const VERDICT_BOX: Record<HealthVerdict, string> = {
  healthy: 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200',
  risky: 'bg-amber-500/10 border-amber-500/30 text-amber-200',
  critical: 'bg-rose-500/10 border-rose-500/35 text-rose-200',
};

const RISK_DOT: Record<ConnectionImpact['riskLevel'], string> = {
  high: 'bg-rose-400',
  medium: 'bg-amber-400',
  low: 'bg-emerald-400',
};

function shortName(id: string): string {
  const parts = id.split('/');
  return parts[parts.length - 1] || id;
}

function ConnectionList({
  title,
  emptyLabel,
  items,
  onJump,
}: {
  title: string;
  emptyLabel: string;
  items: ConnectionImpact[];
  onJump: (id: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <h4 className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">
        {title} ({items.length})
      </h4>
      {items.length === 0 ? (
        <p className="text-[11px] text-gray-500 italic">{emptyLabel}</p>
      ) : (
        <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
          {items.slice(0, 8).map((item) => (
            <button
              key={`${item.direction}-${item.nodeId}`}
              type="button"
              onClick={() => onJump(item.nodeId)}
              className="w-full text-left rounded-lg bg-gray-900/70 hover:bg-gray-800/90 border border-gray-800 p-2 transition-colors space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 min-w-0">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${RISK_DOT[item.riskLevel]}`} />
                  <span className="text-[11px] font-mono text-gray-100 truncate" title={item.nodeId}>
                    {shortName(item.nodeId)}
                  </span>
                </span>
                <span className="text-[10px] font-mono text-gray-400 shrink-0">
                  {item.neighborHealth}/100
                </span>
              </div>
              <p className="text-[10px] text-gray-400 leading-relaxed">{item.reason}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function NodeAdvisorSection({ node, graph, onSelectNode }: NodeAdvisorSectionProps) {
  const diagnosis = useMemo(() => diagnoseNode(node, graph), [node, graph]);
  const nodeMap = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph.nodes]);

  const handleJump = (targetId: string) => {
    const target = nodeMap.get(targetId);
    if (target && onSelectNode) onSelectNode(target);
  };

  return (
    <div className="space-y-4">
      <div className={`rounded-xl border p-3 space-y-2 ${VERDICT_BOX[diagnosis.verdict]}`}>
        <div className="flex items-center justify-between">
          <span className="text-[10px] uppercase tracking-wider font-bold">
            ¿Por qué es {diagnosis.verdictLabel}?
          </span>
          <span className="text-[10px] font-mono opacity-85">
            Radio de impacto: {diagnosis.blastRadiusCount}
          </span>
        </div>
        <p className="text-[11px] text-gray-100 leading-relaxed">{diagnosis.summary}</p>

        {diagnosis.penalties.length > 0 && (
          <div className="space-y-1 pt-1 border-t border-white/10">
            {diagnosis.penalties.map((pen) => (
              <div key={pen.factor} className="text-[10px] flex items-start justify-between gap-2">
                <span className="text-gray-200">{pen.label}</span>
                <span className="font-mono font-bold text-rose-300 shrink-0">-{pen.pointsLost} pts</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <h3 className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">
          🛠️ Cómo mejorar este archivo
        </h3>
        <ul className="space-y-1.5">
          {diagnosis.recommendations.map((rec, idx) => (
            <li
              key={idx}
              className="rounded-lg bg-indigo-950/35 border border-indigo-500/20 px-2.5 py-2 text-[11px] text-indigo-100 leading-relaxed"
            >
              {rec}
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-3 pt-1 border-t border-gray-800/70">
        <ConnectionList
          title="🔗 A quién afecta si lo cambias"
          emptyLabel="Ningún otro módulo importa directamente este archivo."
          items={diagnosis.impactsOnOthers}
          onJump={handleJump}
        />
        <ConnectionList
          title="📥 De quién depende y cómo le afecta"
          emptyLabel="No depende de otros archivos internos del proyecto."
          items={diagnosis.dependsOnRisks}
          onJump={handleJump}
        />
      </div>
    </div>
  );
}

