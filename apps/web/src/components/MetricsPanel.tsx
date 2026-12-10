'use client';

import type { GraphNode, ProjectGraph } from '@analysoft/types';
import { ProjectAdvisorCard } from '@/components/advisor/ProjectAdvisorCard';
import { getRoleMeta } from '@/lib/icons';

interface MetricsPanelProps {
  graph: ProjectGraph;
  onSelectNode?: (node: GraphNode) => void;
}

const TIER_COLORS = {
  green:  { bg: 'bg-emerald-500/10', text: 'text-emerald-400', border: 'border-emerald-500/20' },
  yellow: { bg: 'bg-amber-500/10',   text: 'text-amber-400',   border: 'border-amber-500/20' },
  red:    { bg: 'bg-red-500/10',     text: 'text-red-400',     border: 'border-red-500/20' },
};

function HealthRing({ score }: { score: number }) {
  const r = 36;
  const circ = 2 * Math.PI * r;
  const offset = circ - (score / 100) * circ;
  const color = score >= 80 ? '#10b981' : score >= 50 ? '#f59e0b' : '#ef4444';

  return (
    <div className="relative flex items-center justify-center w-24 h-24">
      <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 88 88">
        <circle cx="44" cy="44" r={r} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="6" />
        <circle cx="44" cy="44" r={r} fill="none" stroke={color} strokeWidth="6"
          strokeDasharray={circ} strokeDashoffset={offset}
          strokeLinecap="round" style={{ transition: 'stroke-dashoffset 1s ease' }} />
      </svg>
      <div className="text-center">
        <div className="text-2xl font-bold" style={{ color }}>{score}</div>
        <div className="text-[9px] text-gray-500 uppercase tracking-wider">Salud Global</div>
      </div>
    </div>
  );
}

export function MetricsPanel({ graph, onSelectNode }: MetricsPanelProps) {
  const { meta, nodes } = graph;

  const greenCount  = nodes.filter((n) => n.healthScore >= 80).length;
  const yellowCount = nodes.filter((n) => n.healthScore >= 50 && n.healthScore < 80).length;
  const redCount    = nodes.filter((n) => n.healthScore < 50).length;

  const circularNodes = nodes.filter((n) => n.metrics.cycleLength > 1).length;
  const avgFanIn = nodes.length
    ? Math.round(nodes.reduce((s, n) => s + n.metrics.fanIn, 0) / nodes.length)
    : 0;
  const maxComplexity = nodes.reduce(
    (max, n) => (n.metrics.cyclomaticComplexity > max ? n.metrics.cyclomaticComplexity : max),
    0,
  );

  const categoryCounts: Record<string, number> = {};
  for (const n of nodes) {
    const meta = getRoleMeta(n.frameworkRole);
    categoryCounts[meta.category] = (categoryCounts[meta.category] ?? 0) + 1;
  }

  const archColor =
    meta.architectureConfidence >= 70 ? 'text-emerald-400' :
    meta.architectureConfidence >= 50 ? 'text-amber-400' : 'text-red-400';

  return (
    <div className="p-4 space-y-5">
      <div>
        <h2 className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">Proyecto Analizado</h2>
        <p className="text-sm font-bold text-gray-200 truncate">{meta.projectName}</p>
        <p className="text-[10px] text-gray-600 mt-0.5">{new Date(meta.generatedAt).toLocaleString()}</p>
      </div>

      <div className="flex flex-col items-center gap-3 py-2 glass rounded-xl">
        <HealthRing score={meta.overallHealthScore} />
        <div className="grid grid-cols-3 gap-2 w-full px-3 pb-2">
          {([
            ['green', greenCount, '🟢', 'Sano'],
            ['yellow', yellowCount, '🟡', 'Riesgo'],
            ['red', redCount, '🔴', 'Crítico'],
          ] as const).map(([tier, count, emoji, label]) => (
            <div key={tier} className={`rounded-lg p-2 text-center border ${TIER_COLORS[tier].bg} ${TIER_COLORS[tier].border}`}>
              <div className="text-xs">{emoji}</div>
              <div className={`text-base font-bold ${TIER_COLORS[tier].text}`}>{count}</div>
              <div className="text-[9px] text-gray-400">{label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Project Advisor: why healthy/risky/critical + actionable recommendations */}
      <ProjectAdvisorCard graph={graph} onSelectNode={onSelectNode} />

      <div className="glass rounded-xl p-3 space-y-2">
        <h3 className="text-[10px] text-gray-500 uppercase tracking-wider">Patrón Arquitectónico</h3>
        <div className="flex items-center justify-between">
          <span className={`text-sm font-bold capitalize ${archColor}`}>
            {meta.detectedArchitecture ?? 'No clasificado'}
          </span>
          <span className="text-xs text-gray-400">{meta.architectureConfidence}% conf.</span>
        </div>
        <div className="w-full h-1.5 bg-gray-800 rounded-full overflow-hidden">
          <div className="h-full rounded-full transition-all duration-700"
            style={{
              width: `${meta.architectureConfidence}%`,
              background: `linear-gradient(90deg, #6366f1, #06b6d4)`,
            }} />
        </div>
      </div>

      <div>
        <h3 className="text-[10px] text-gray-500 uppercase tracking-wider mb-2">Desglose Técnico</h3>
        <div className="space-y-1.5">
          {Object.entries(categoryCounts).map(([cat, count]) => (
            <div key={cat} className="flex items-center justify-between py-1 px-2 rounded-lg bg-gray-900/40 text-xs">
              <span className="text-gray-300">{cat}</span>
              <span className="font-mono font-bold text-indigo-400">{count}</span>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-[10px] text-gray-500 uppercase tracking-wider mb-2">Métricas Clave</h3>
        <div className="space-y-2 text-xs">
          {[
            { label: 'Total de archivos', value: nodes.length },
            { label: 'Archivos en ciclos', value: circularNodes, alert: circularNodes > 0 },
            { label: 'Promedio acoplamiento', value: avgFanIn, alert: avgFanIn > 10 },
            { label: 'Máxima complejidad', value: maxComplexity, alert: maxComplexity > 20 },
          ].map((m) => (
            <div key={m.label} className="flex items-center justify-between">
              <span className="text-gray-400">{m.label}</span>
              <span className={`font-mono font-semibold ${m.alert ? 'text-amber-400' : 'text-gray-200'}`}>
                {m.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
