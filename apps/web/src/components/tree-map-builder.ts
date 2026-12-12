/**
 * tree-map-builder.ts
 * Builds a navigable folder-first architecture tree with collapsible folders
 * and compact multi-column file grids so large repositories stay readable
 * starting from the root folder.
 */

import type { GraphNode } from '@analysoft/types';
import { getRoleMeta } from '@/lib/icons';
import { roleEmoji, healthColor } from './tree-map-utils';

export interface TreeCard {
  id: string;
  label: string;
  icon: string;
  categoryLabel: string;
  borderColor: string;
  healthScore: number;
  node?: GraphNode;
  children: TreeCard[];
  isFolder: boolean;
  isRoot?: boolean;
  isCollapsed?: boolean;
  totalFilesCount?: number;
  depth: number;
  path: string;
}

export interface PositionedCard {
  card: TreeCard;
  x: number;
  y: number;
  width: number;
  height: number;
  children: PositionedCard[];
  /** True when leaf files under a folder were arranged in a compact multi-row grid */
  isGridChild?: boolean;
}

export const CARD_W = 124;
export const CARD_H = 104;
export const H_GAP = 22;
export const V_GAP = 54;
export const GRID_ROW_GAP = 16;
export const CONNECTOR_DROP = 22;
const MAX_LEAF_GRID_COLS = 4;

interface DirNode {
  name: string;
  path: string;
  files: GraphNode[];
  subdirs: Map<string, DirNode>;
}

function buildDirTree(nodes: GraphNode[]): DirNode {
  const root: DirNode = { name: '', path: '', files: [], subdirs: new Map() };
  for (const n of nodes) {
    const parts = n.id.replace(/\\/g, '/').split('/').filter(Boolean);
    let current = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (!current.subdirs.has(part)) {
        const p = current.path ? `${current.path}/${part}` : part;
        current.subdirs.set(part, { name: part, path: p, files: [], subdirs: new Map() });
      }
      current = current.subdirs.get(part)!;
    }
    current.files.push(n);
  }
  return root;
}

function collectDirStats(dir: DirNode): { count: number; scoreSum: number } {
  let count = dir.files.length;
  let scoreSum = dir.files.reduce((sum, f) => sum + f.healthScore, 0);
  for (const sub of dir.subdirs.values()) {
    const subStats = collectDirStats(sub);
    count += subStats.count;
    scoreSum += subStats.scoreSum;
  }
  return { count, scoreSum };
}

function dirNodeToCard(
  dir: DirNode,
  depth: number,
  collapsedDirs: ReadonlySet<string>,
): TreeCard {
  const dirId = `dir:${dir.path || 'root'}`;
  const isRoot = depth === 0;
  const isCollapsed = !isRoot && collapsedDirs.has(dirId);

  const sortedSubdirs = [...dir.subdirs.values()].sort((a, b) => a.name.localeCompare(b.name));
  const sortedFiles = [...dir.files].sort((a, b) => a.id.localeCompare(b.id));

  const childCards: TreeCard[] = [];
  if (!isCollapsed) {
    for (const sub of sortedSubdirs) {
      childCards.push(dirNodeToCard(sub, depth + 1, collapsedDirs));
    }
    for (const f of sortedFiles) {
      const meta = getRoleMeta(f.frameworkRole);
      childCards.push({
        id: f.id,
        label: f.id.split('/').pop() ?? f.id,
        icon: roleEmoji(f.frameworkRole),
        categoryLabel: meta.displayName,
        borderColor: healthColor(f.healthScore),
        healthScore: f.healthScore,
        node: f,
        children: [],
        isFolder: false,
        depth: depth + 1,
        path: f.id,
      });
    }
  }

  const stats = collectDirStats(dir);
  const avgScore = stats.count > 0 ? Math.round(stats.scoreSum / stats.count) : 100;

  return {
    id: dirId,
    label: dir.name || 'Carpeta Raíz',
    icon: isRoot ? '🏠' : isCollapsed ? '📁' : '📂',
    categoryLabel: isRoot ? 'RAÍZ' : 'CARPETA',
    borderColor: healthColor(avgScore),
    healthScore: avgScore,
    children: childCards,
    isFolder: true,
    isRoot,
    isCollapsed,
    totalFilesCount: stats.count,
    depth,
    path: dir.path,
  };
}

/**
 * Returns default collapsed directory IDs so large repositories open cleanly
 * focused on the root folder and its top-level structure instead of a 40,000px strip.
 */
export function computeDefaultCollapsedDirs(nodes: GraphNode[]): Set<string> {
  const collapsed = new Set<string>();
  if (nodes.length <= 28) return collapsed;

  const root = buildDirTree(nodes);
  const walk = (dir: DirNode, depth: number) => {
    const dirId = `dir:${dir.path || 'root'}`;
    const stats = collectDirStats(dir);
    // Keep root (depth 0) and a single top-level wrapper folder (like `src`) open;
    // collapse dense subfolders so the user sees the clean architecture tree from the root first.
    const isSingleChildWrapper = depth === 1 && root.subdirs.size === 1 && root.files.length <= 4;
    if (depth >= 2 || (depth === 1 && !isSingleChildWrapper && stats.count > 8)) {
      collapsed.add(dirId);
      return;
    }
    for (const sub of dir.subdirs.values()) {
      walk(sub, depth + 1);
    }
  };
  walk(root, 0);
  return collapsed;
}

export function collectAllFolderIds(nodes: GraphNode[]): Set<string> {
  const ids = new Set<string>();
  const root = buildDirTree(nodes);
  const walk = (dir: DirNode, depth: number) => {
    if (depth > 0) ids.add(`dir:${dir.path}`);
    for (const sub of dir.subdirs.values()) walk(sub, depth + 1);
  };
  walk(root, 0);
  return ids;
}

export function buildTree(
  nodes: GraphNode[],
  collapsedDirs: ReadonlySet<string> = new Set(),
): TreeCard[] {
  return [dirNodeToCard(buildDirTree(nodes), 0, collapsedDirs)];
}

function layoutCard(card: TreeCard, startX: number, startY: number): PositionedCard {
  if (card.children.length === 0) {
    return {
      card,
      x: startX + CARD_W / 2,
      y: startY,
      width: CARD_W,
      height: CARD_H,
      children: [],
    };
  }

  const allLeafFiles = card.children.every((c) => !c.isFolder);

  // Arrange pure leaf files under a folder in a compact multi-row grid (up to 4 columns)
  if (allLeafFiles && card.children.length > MAX_LEAF_GRID_COLS) {
    const cols = Math.min(MAX_LEAF_GRID_COLS, card.children.length);
    const rows = Math.ceil(card.children.length / cols);
    const gridWidth = cols * CARD_W + (cols - 1) * H_GAP;
    const gridHeight = rows * CARD_H + (rows - 1) * GRID_ROW_GAP;
    const childStartY = startY + CARD_H + V_GAP;

    const positionedChildren: PositionedCard[] = card.children.map((child, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      return {
        card: child,
        x: startX + col * (CARD_W + H_GAP) + CARD_W / 2,
        y: childStartY + row * (CARD_H + GRID_ROW_GAP),
        width: CARD_W,
        height: CARD_H,
        children: [],
        isGridChild: true,
      };
    });

    return {
      card,
      x: startX + gridWidth / 2,
      y: startY,
      width: Math.max(CARD_W, gridWidth),
      height: CARD_H + V_GAP + gridHeight,
      children: positionedChildren,
    };
  }

  // Standard hierarchical layout for folders and small child lists
  const positionedChildren: PositionedCard[] = [];
  let cursorX = startX;
  let maxChildBottom = startY + CARD_H;

  for (const child of card.children) {
    const placed = layoutCard(child, cursorX, startY + CARD_H + V_GAP);
    positionedChildren.push(placed);
    cursorX += placed.width + H_GAP;
    const bottom = placed.y + placed.height;
    if (bottom > maxChildBottom) maxChildBottom = bottom;
  }

  const childrenTotalWidth =
    positionedChildren.reduce((sum, c) => sum + c.width, 0) +
    (positionedChildren.length - 1) * H_GAP;
  const firstChildX = positionedChildren[0].x;
  const lastChildX = positionedChildren[positionedChildren.length - 1].x;
  const cardX = (firstChildX + lastChildX) / 2;

  return {
    card,
    x: cardX,
    y: startY,
    width: Math.max(CARD_W, childrenTotalWidth),
    height: maxChildBottom - startY,
    children: positionedChildren,
  };
}

export function layoutTree(cards: TreeCard[], startX = 0, startY = 0): PositionedCard[] {
  const result: PositionedCard[] = [];
  let currentX = startX;
  for (const card of cards) {
    const placed = layoutCard(card, currentX, startY);
    result.push(placed);
    currentX += placed.width + H_GAP;
  }
  return result;
}

export function getBounds(positioned: PositionedCard[]): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  function walk(pcs: PositionedCard[]) {
    for (const pc of pcs) {
      const left = pc.x - CARD_W / 2;
      const right = pc.x + CARD_W / 2;
      if (left < minX) minX = left;
      if (right > maxX) maxX = right;
      if (pc.y < minY) minY = pc.y;
      if (pc.y + CARD_H > maxY) maxY = pc.y + CARD_H;
      walk(pc.children);
    }
  }

  walk(positioned);
  if (!Number.isFinite(minX)) {
    return { minX: 0, minY: 0, maxX: CARD_W, maxY: CARD_H };
  }
  return { minX, minY, maxX, maxY };
}
