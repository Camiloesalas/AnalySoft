'use client';

import React, { useState, useMemo } from 'react';
import type { GraphNode, ProjectFileEntry, ProjectFileKind } from '@analysoft/types';
import { getRoleMeta } from '@/lib/icons';
import {
  buildDirectoryTree,
  filterDirectoryTree,
  type DirectoryTreeNode,
  type FileTreeMode,
} from './file-tree-builder';

interface FileTreeProps {
  nodes: GraphNode[];
  projectFiles?: ProjectFileEntry[];
  selectedNodeId: string | null;
  onSelectNode: (node: GraphNode | null) => void;
}

const FILE_KIND_META: Record<ProjectFileKind, { icon: string; badge: string | null; badgeClass: string }> = {
  code: { icon: '📄', badge: null, badgeClass: '' },
  test: { icon: '🧪', badge: 'TST', badgeClass: 'bg-cyan-500/15 text-cyan-400' },
  config: { icon: '⚙️', badge: 'CFG', badgeClass: 'bg-slate-700/70 text-slate-300' },
  doc: { icon: '📝', badge: 'DOC', badgeClass: 'bg-indigo-500/15 text-indigo-300' },
  data: { icon: '🗄️', badge: 'DAT', badgeClass: 'bg-amber-500/15 text-amber-300' },
  asset: { icon: '🖼️', badge: 'AST', badgeClass: 'bg-fuchsia-500/15 text-fuchsia-300' },
  other: { icon: '📄', badge: null, badgeClass: '' },
};

export function FileTree({ nodes, projectFiles, selectedNodeId, onSelectNode }: FileTreeProps) {
  const hasFullTree = Boolean(projectFiles && projectFiles.length > 0);
  const [mode, setMode] = useState<FileTreeMode>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const effectiveMode: FileTreeMode = hasFullTree ? mode : 'code';

  const treeRoot = useMemo(
    () => buildDirectoryTree(nodes, projectFiles, effectiveMode),
    [nodes, projectFiles, effectiveMode],
  );

  const visibleRoot = useMemo(
    () => filterDirectoryTree(treeRoot, searchQuery),
    [treeRoot, searchQuery],
  );

  const isSearching = searchQuery.trim().length > 0;
  const defaultExpanded = isSearching || treeRoot.fileCount <= 25;

  return (
    <div className="p-3 text-xs space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[10px] text-gray-500 uppercase tracking-wider font-bold truncate">
          Estructura ({visibleRoot.fileCount} {visibleRoot.fileCount === 1 ? 'archivo' : 'archivos'})
        </h3>
        {hasFullTree && (
          <div className="flex items-center rounded bg-gray-900/90 border border-gray-800 p-0.5 text-[10px] shrink-0">
            <button
              type="button"
              onClick={() => setMode('all')}
              className={`px-1.5 py-0.5 rounded transition-colors ${
                effectiveMode === 'all'
                  ? 'bg-indigo-600/80 text-white font-semibold'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              Todo
            </button>
            <button
              type="button"
              onClick={() => setMode('code')}
              className={`px-1.5 py-0.5 rounded transition-colors ${
                effectiveMode === 'code'
                  ? 'bg-indigo-600/80 text-white font-semibold'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              Código ({nodes.length})
            </button>
          </div>
        )}
      </div>

      <input
        type="text"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        placeholder="Filtrar archivos o carpetas..."
        aria-label="Filtrar estructura del proyecto"
        className="w-full px-2 py-1 text-[11px] rounded bg-gray-900/80 border border-gray-800 text-gray-200 placeholder-gray-500 focus:outline-none focus:border-indigo-500/70"
      />

      <div className="space-y-0.5 max-h-[calc(100vh-250px)] overflow-y-auto pr-1">
        {visibleRoot.children.length === 0 ? (
          <p className="text-[11px] text-gray-500 py-3 text-center">
            Sin coincidencias para &quot;{searchQuery}&quot;
          </p>
        ) : (
          visibleRoot.children.map((child) => (
            <TreeItem
              key={`${effectiveMode}:${child.path}`}
              item={child}
              selectedNodeId={selectedNodeId}
              onSelectNode={onSelectNode}
              defaultExpanded={defaultExpanded}
              forceExpanded={isSearching}
            />
          ))
        )}
      </div>
    </div>
  );
}

function TreeItem({
  item,
  selectedNodeId,
  onSelectNode,
  defaultExpanded,
  forceExpanded,
}: {
  item: DirectoryTreeNode;
  selectedNodeId: string | null;
  onSelectNode: (node: GraphNode | null) => void;
  defaultExpanded: boolean;
  forceExpanded: boolean;
}) {
  const containsSelected = Boolean(
    selectedNodeId && item.isFolder && selectedNodeId.startsWith(`${item.path}/`),
  );
  const [userOpen, setUserOpen] = useState<boolean | null>(null);
  const expanded = forceExpanded || (userOpen ?? (defaultExpanded || containsSelected));

  if (item.isFolder) {
    return (
      <div>
        <button
          type="button"
          onClick={() => setUserOpen(!expanded)}
          className="flex items-center justify-between gap-1.5 w-full text-left py-1 px-1.5 rounded hover:bg-gray-800/50 text-gray-300 font-medium text-xs transition-colors"
        >
          <div className="flex items-center gap-1.5 truncate">
            <span className="text-[10px] text-gray-500 w-3">{expanded ? '▼' : '▶'}</span>
            <span className="text-amber-400">📁</span>
            <span className="truncate">{item.name}</span>
          </div>
          <span className="text-[10px] text-gray-600 font-mono shrink-0">{item.fileCount}</span>
        </button>
        {expanded && (
          <div className="pl-3 border-l border-gray-800/60 ml-2 space-y-0.5 mt-0.5">
            {item.children.map((child) => (
              <TreeItem
                key={child.path}
                item={child}
                selectedNodeId={selectedNodeId}
                onSelectNode={onSelectNode}
                defaultExpanded={defaultExpanded}
                forceExpanded={forceExpanded}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  if (item.graphNode) {
    const isSelected = selectedNodeId === item.graphNode.id;
    const healthScore = item.healthScore ?? 100;
    const roleMeta = getRoleMeta(item.graphNode.frameworkRole);
    const healthBadgeColor =
      healthScore >= 80
        ? 'bg-emerald-500/20 text-emerald-400'
        : healthScore >= 50
          ? 'bg-amber-500/20 text-amber-400'
          : 'bg-rose-500/20 text-rose-400';

    return (
      <button
        type="button"
        onClick={() => item.graphNode && onSelectNode(item.graphNode)}
        className={`flex items-center justify-between w-full text-left py-1 px-1.5 rounded text-xs transition-all ${
          isSelected
            ? 'bg-purple-950/60 text-purple-200 border border-purple-800/60 font-semibold'
            : 'hover:bg-gray-800/40 text-gray-200'
        }`}
      >
        <div className="flex items-center gap-1.5 truncate pr-2">
          <span className="text-gray-400">📄</span>
          <span className="truncate">{item.name}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {roleMeta && (
            <span className="text-[9px] text-gray-500 bg-gray-900 px-1 py-0.5 rounded uppercase font-mono">
              {roleMeta.displayName.slice(0, 3)}
            </span>
          )}
          <span className={`text-[10px] px-1 py-0.5 rounded font-mono font-bold ${healthBadgeColor}`}>
            {healthScore}%
          </span>
        </div>
      </button>
    );
  }

  const kindMeta = FILE_KIND_META[item.fileKind ?? 'other'];

  return (
    <div
      title="Archivo del proyecto (fuera del grafo de dependencias)"
      className="flex items-center justify-between w-full text-left py-1 px-1.5 rounded text-xs text-gray-500 hover:bg-gray-800/25 transition-colors"
    >
      <div className="flex items-center gap-1.5 truncate pr-2">
        <span className="opacity-75">{kindMeta.icon}</span>
        <span className="truncate">{item.name}</span>
      </div>
      {kindMeta.badge && (
        <span className={`text-[9px] px-1 py-0.5 rounded uppercase font-mono shrink-0 ${kindMeta.badgeClass}`}>
          {kindMeta.badge}
        </span>
      )}
    </div>
  );
}
