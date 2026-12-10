import type { GraphNode } from '@analysoft/types';

export function sanitizeUmlAlias(raw: string, index: number): string {
  const cleaned = raw.replace(/[^A-Za-z0-9_]/g, '_').replace(/^_+/, '').slice(0, 28);
  return `N${index}_${cleaned || 'mod'}`;
}

export function shortEntityName(id: string): string {
  const parts = id.split('/');
  const file = parts[parts.length - 1] || id;
  return file.replace(/\.[^.]+$/, '') || file;
}

export function extractGroupKey(node: GraphNode): string {
  if (node.packageScope) return node.packageScope;
  const parts = node.id.split('/').filter(Boolean);
  if (parts.length >= 3) return `${parts[0]}/${parts[1]}`;
  if (parts.length === 2) return parts[0];
  return node.layer ?? 'root';
}

export function listAvailableGroups(nodes: GraphNode[]): string[] {
  const counts = new Map<string, number>();
  for (const node of nodes) {
    const key = extractGroupKey(node);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([key]) => key);
}

