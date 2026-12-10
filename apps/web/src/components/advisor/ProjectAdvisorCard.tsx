'use client';

import React, { useMemo } from 'react';
import { diagnoseProject, type HealthVerdict, type ProjectRecommendation } from '@analysoft/core';
import type { GraphNode, ProjectGraph } from '@analysoft/types';

interface ProjectAdvisorCardProps {
  graph: ProjectGraph;
  onSelectNode?: (node: GraphNode) => void;
}

const VERDICT_STYLE: Record<HealthVerdict, { box: string; badge: string }> = {
  healthy: {
    box: 'bg-emerald-500/10 border-emerald-500/25',
    badge: 'bg-emerald-500/20 text-emerald-300',
  },
  risky: {
    box: 'bg-amber-500/10 border-amber-500/30',
    badge: 'bg-amber-500/20 text-amber-300',
  },
  critical: {
    box: 'bg-rose-500/10 border-rose-500/35',
    badge: 'bg-rose-500/20 text-rose-300',
  },
};

const PRIORITY_STYLE: Record<ProjectRecommendation['priority'], string> = {
  critical: 'bg-rose-500/20 text-rose-300',
  high: 'bg-amber-500/20 text-amber-300',
  medium: 'bg-sky-500/20 text-sky-300',
  low: 'bg-emerald-500/20 text-emerald-300',
};

function shortFileName(id: string): string {
  const parts = id.split('/');
  return parts[parts.length - 1] || id;
}

export function ProjectAdvisorCard({ graph, onSelectNode }: ProjectAdvisorCardProps) {
  const diagnosis = useMemo(() => diagnoseProject(graph), [graph]);
  const nodeMap = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph.nodes]);
  const style = VERDICT_STYLE[diagnosis.verdict];

  const handleJump = (nodeId: string) => {
    const target = nodeMap.get(nodeId);
    if (target && onSelectNode) onSelectNode(target);
  };

  return (
    <div className="space-y-3">
      <div className={`rounded-xl border p-3 space-y-1.5 ${style.box}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] uppercase tracking-wider text-gray-300 font-semibold">
            Diagnóstico del Proyecto
          </span>
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${style.badge}`}>
            {diagnosis.verdictLabel}
          </span>
        </div>
        <p className="text-[11px] text-gray-200 leading-relaxed">{diagnosis.summary}</p>
      </div>

      {diagnosis.recommendations.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">
            💡 Cómo mejorar tu salud
          </h3>
          {diagnosis.recommendations.map((rec) => (
            <div
              key={rec.id}
              className="rounded-xl bg-gray-900/60 border border-gray-800/90 p-2.5 space-y-1.5 text-[11px]"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${PRIORITY_STYLE[rec.priority]}`}>
                  {rec.priority}
                </span>
                <span className="text-[10px] font-mono text-emerald-400">
                  +{rec.estimatedHealthGain} pts est.
                </span>
              </div>
              <div className="font-semibold text-gray-100 leading-snug">{rec.title}</div>
              <p className="text-[10px] text-gray-400 leading-relaxed">{rec.why}</p>
              <p className="text-[10px] text-indigo-300 leading-relaxed">
                <strong className="text-indigo-200">Acción:</strong> {rec.action}
              </p>
              {rec.targetNodeIds.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {rec.targetNodeIds.slice(0, 3).map((id) => (
                    <button
                      key={id}
                      type="button"
                      title={id}
                      onClick={() => handleJump(id)}
                      className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/15 hover:bg-indigo-500/30 border border-indigo-500/30 text-indigo-200 truncate max-w-[160px] transition-colors"
                    >
                      {shortFileName(id)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {diagnosis.topOffenders.length > 0 && (
        <div className="space-y-1.5">
          <h3 className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">
            🎯 Archivos prioritarios
          </h3>
          {diagnosis.topOffenders.map((off) => (
            <button
              key={off.nodeId}
              type="button"
              onClick={() => handleJump(off.nodeId)}
              className="w-full text-left rounded-lg bg-gray-900/50 hover:bg-gray-800/80 border border-gray-800/80 px-2.5 py-1.5 transition-colors"
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-mono text-gray-200 truncate" title={off.nodeId}>
                  {shortFileName(off.nodeId)}
                </span>
                <span
                  className={`font-mono font-bold text-[10px] ${
                    off.healthScore < 50 ? 'text-rose-400' : 'text-amber-400'
                  }`}
                >
                  {off.healthScore}/100
                </span>
              </div>
              <div className="text-[9px] text-gray-400 truncate mt-0.5">{off.topReason}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

