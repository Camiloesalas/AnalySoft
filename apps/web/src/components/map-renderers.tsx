'use client';

import React from 'react';
import type { GraphNode, ArchitectureLayer } from '@analysoft/types';

export function MapLayerHeader({
  layer,
  count,
  color,
  icon,
}: {
  layer: ArchitectureLayer;
  count: number;
  color: string;
  icon: string;
}) {
  const titles: Record<string, string> = {
    presentation: 'Capa de Presentación (Frontend / UI / Controllers)',
    application: 'Capa de Aplicación (Use Cases / Services)',
    domain: 'Capa de Dominio (Entities / Business Logic)',
    infrastructure: 'Capa de Infraestructura (DB / Adapters / External APIs)',
  };

  const layerKey = layer ?? 'unclassified';
  const displayTitle = titles[layerKey] ?? `Capa ${layerKey.toUpperCase()}`;

  return (
    <div className="flex items-center justify-between border-b border-indigo-900/40 pb-3 mb-4">
      <div className="flex items-center gap-2.5">
        <span className="text-xl">{icon}</span>
        <h3 className="text-sm font-extrabold text-gray-100 tracking-wide uppercase">{displayTitle}</h3>
      </div>
      <span
        className="px-2.5 py-0.5 rounded-full text-xs font-bold border"
        style={{ borderColor: `${color}40`, backgroundColor: `${color}15`, color }}
      >
        {count} componentes
      </span>
    </div>
  );
}

export function MapNodeCard({
  node,
  isSelected,
  onSelect,
}: {
  node: GraphNode;
  isSelected: boolean;
  onSelect: (node: GraphNode) => void;
}) {
  const fileName = node.id.split('/').pop() ?? node.id;
  const isHealthy = node.healthScore >= 80;
  const isWarning = node.healthScore >= 60 && node.healthScore < 80;

  const badgeColor = isHealthy ? 'text-emerald-400 bg-emerald-950/60 border-emerald-800/50' : isWarning ? 'text-amber-400 bg-amber-950/60 border-amber-800/50' : 'text-rose-400 bg-rose-950/60 border-rose-800/50';

  return (
    <div
      id={`map-node-${node.id.replace(/[^a-zA-Z0-9]/g, '-')}`}
      onClick={() => onSelect(node)}
      className={`glass rounded-xl p-3.5 cursor-pointer transition-all duration-200 border ${
        isSelected
          ? 'border-purple-500 shadow-lg shadow-purple-500/25 scale-[1.02] bg-purple-950/20'
          : 'border-indigo-500/20 hover:border-indigo-400/40 hover:scale-[1.01]'
      }`}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-bold text-gray-200 truncate max-w-[180px]" title={node.id}>
          {fileName}
        </span>
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badgeColor}`}>
          {node.healthScore}%
        </span>
      </div>

      <div className="flex items-center justify-between text-[11px] text-gray-400">
        <span className="capitalize">{node.frameworkRole ?? 'unclassified'}</span>
        <span>{node.loc} LOC</span>
      </div>
    </div>
  );
}
