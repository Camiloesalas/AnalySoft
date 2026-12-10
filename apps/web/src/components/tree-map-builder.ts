/**
 * tree-map-builder.ts
 * buildTree and layoutTree extracted from tree-map-layout.tsx.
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
  path: string;
}

export interface PositionedCard {
  card: TreeCard;
  x: number;
  y: number;
  width: number;
  children: PositionedCard[];
}

export const CARD_W = 96;
export const CARD_H = 104;
export const H_GAP = 24;
export const V_GAP = 48;
export const CONNECTOR_DROP = 20;

interface DirNode {
  name: string;
  path: string;
  files: GraphNode[];
  subdirs: Map<string, DirNode>;
}

function buildDirTree(nodes: GraphNode[]): DirNode {
  const root: DirNode = { name: '', path: '', files: [], subdirs: new Map() };
  for (const n of nodes) {
    const parts = n.id.split('/').filter(Boolean);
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

function dirNodeToCard(dir: DirNode): TreeCard {
  const childCards: TreeCard[] = [];
  for (const sub of dir.subdirs.values()) childCards.push(dirNodeToCard(sub));
  for (const f of dir.files) {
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
      path: f.id,
    });
  }

  const totalScore =
    dir.files.length > 0
      ? Math.round(dir.files.reduce((sum, fn) => sum + fn.healthScore, 0) / dir.files.length)
      : 85;

  return {
    id: `dir:${dir.path || 'root'}`,
    label: dir.name || 'Proyecto Root',
    icon: dir.name ? '📁' : '🚀',
    categoryLabel: dir.name ? 'DIRECTORIO' : 'ROOT',
    borderColor: healthColor(totalScore),
    healthScore: totalScore,
    children: childCards,
    isFolder: true,
    path: dir.path,
  };
}

export function buildTree(nodes: GraphNode[]): TreeCard[] {
  return [dirNodeToCard(buildDirTree(nodes))];
}

export function layoutTree(cards: TreeCard[], startX = 0, startY = 0): PositionedCard[] {
  const result: PositionedCard[] = [];
  let currentX = startX;

  for (const card of cards) {
    const positionedChildren = layoutTree(card.children, currentX, startY + CARD_H + V_GAP);
    let subtreeWidth = CARD_W;
    let cardX = currentX + CARD_W / 2;

    if (positionedChildren.length > 0) {
      const firstChildX = positionedChildren[0].x;
      const lastChildX = positionedChildren[positionedChildren.length - 1].x;
      cardX = (firstChildX + lastChildX) / 2;
      const childrenTotalWidth =
        positionedChildren.reduce((sum, c) => sum + c.width, 0) +
        (positionedChildren.length - 1) * H_GAP;
      subtreeWidth = Math.max(CARD_W, childrenTotalWidth);
    }

    result.push({ card, x: cardX, y: startY, width: subtreeWidth, children: positionedChildren });
    currentX += subtreeWidth + H_GAP;
  }

  return result;
}

export function getBounds(positioned: PositionedCard[]): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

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
  return { minX, minY, maxX, maxY };
}
