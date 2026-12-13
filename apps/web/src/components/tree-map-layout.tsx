'use client';

import React from 'react';
import type { GraphNode } from '@analysoft/types';
import type { PositionedCard } from './tree-map-builder';
import { CARD_W, CARD_H, CONNECTOR_DROP } from './tree-map-builder';

export function SvgCard({
  pc,
  selectedNodeId,
  onSelectNode,
  onToggleFolder,
}: {
  pc: PositionedCard;
  selectedNodeId: string | null;
  onSelectNode: (node: GraphNode | null) => void;
  onToggleFolder?: (folderId: string) => void;
}) {
  const { card, x, y } = pc;
  const isSelected = card.node ? selectedNodeId === card.node.id : false;
  const isFile = !card.isFolder;
  const canToggle = card.isFolder && !card.isRoot && Boolean(onToggleFolder);
  const cardLeft = x - CARD_W / 2;
  const maxChars = 15;
  const title = card.label.length > maxChars ? `${card.label.substring(0, maxChars - 1)}…` : card.label;
  const sharedFont = '"Inter", "Segoe UI", system-ui, sans-serif';
  const strokeColor = isSelected
    ? '#818cf8'
    : card.isRoot
      ? '#6366f1'
      : card.borderColor;

  return (
    <g
      id={`tree-card-${card.id.replace(/[^a-zA-Z0-9]/g, '-')}`}
      transform={`translate(${cardLeft}, ${y})`}
      onClick={(e) => {
        e.stopPropagation();
        if (card.node) {
          onSelectNode(card.node);
        } else if (canToggle && onToggleFolder) {
          onToggleFolder(card.id);
        }
      }}
      style={{ cursor: isFile || canToggle ? 'pointer' : 'default' }}
      filter={isSelected || card.isRoot ? 'url(#glow-selected)' : undefined}
    >
      <title>
        {card.isFolder
          ? `${card.path || 'Carpeta Raíz'} (${card.totalFilesCount ?? 0} archivos · Salud ${card.healthScore}%)${canToggle ? ' — Clic para expandir/colapsar' : ''}`
          : `${card.path} (Salud ${card.healthScore}%)`}
      </title>

      <rect
        width={CARD_W}
        height={CARD_H}
        rx={12}
        ry={12}
        fill={card.isRoot ? '#131936' : card.isFolder ? '#0f172a' : '#0b101d'}
        stroke={strokeColor}
        strokeWidth={isSelected || card.isRoot ? 2.2 : 1.4}
      />

      <rect
        width={CARD_W}
        height={22}
        rx={12}
        ry={12}
        fill={card.isRoot ? '#6366f1' : card.borderColor}
        opacity={card.isRoot ? 0.25 : 0.14}
      />

      <text
        x={CARD_W / 2}
        y={14}
        textAnchor="middle"
        fontSize={7.5}
        fontWeight="800"
        fontFamily={sharedFont}
        fill={card.isRoot ? '#c7d2fe' : card.borderColor}
        letterSpacing={0.8}
      >
        {card.categoryLabel.toUpperCase()}
      </text>

      <text
        x={CARD_W / 2}
        y={49}
        textAnchor="middle"
        fontSize={24}
        fontFamily='"Apple Color Emoji", "Noto Color Emoji", sans-serif'
      >
        {card.icon}
      </text>

      <text
        x={CARD_W / 2}
        y={71}
        textAnchor="middle"
        fontSize={10.5}
        fontWeight="700"
        fontFamily={sharedFont}
        fill="#f1f5f9"
        style={{ textRendering: 'geometricPrecision' }}
      >
        {title}
      </text>

      {isFile ? (
        <text
          x={CARD_W / 2}
          y={89}
          textAnchor="middle"
          fontSize={8.5}
          fontWeight="600"
          fontFamily={sharedFont}
          fill={card.borderColor}
        >
          Salud {card.healthScore}%
        </text>
      ) : (
        <text
          x={CARD_W / 2}
          y={89}
          textAnchor="middle"
          fontSize={8.5}
          fontWeight="600"
          fontFamily={sharedFont}
          fill={card.isCollapsed ? '#a5b4fc' : '#94a3b8'}
        >
          {canToggle ? (card.isCollapsed ? '▸ ' : '▾ ') : ''}
          {card.totalFilesCount ?? 0} arch. · {card.healthScore}%
        </text>
      )}
    </g>
  );
}

export function SvgConnectors({ pc }: { pc: PositionedCard }) {
  if (pc.children.length === 0) return null;

  const parentBottomY = pc.y + CARD_H;
  const junctionY = parentBottomY + CONNECTOR_DROP;
  const isGridBlock = pc.children.some((c) => c.isGridChild);

  if (isGridBlock) {
    // Draw a subtle framed group container around the compact file grid + clean trunk from folder
    const minLeft = Math.min(...pc.children.map((c) => c.x - CARD_W / 2)) - 12;
    const maxRight = Math.max(...pc.children.map((c) => c.x + CARD_W / 2)) + 12;
    const minTop = Math.min(...pc.children.map((c) => c.y)) - 12;
    const maxBottom = Math.max(...pc.children.map((c) => c.y + CARD_H)) + 12;
    return (
      <>
        <line
          x1={pc.x}
          y1={parentBottomY}
          x2={pc.x}
          y2={minTop}
          stroke="#475569"
          strokeWidth={1.6}
        />
        <rect
          x={minLeft}
          y={minTop}
          width={maxRight - minLeft}
          height={maxBottom - minTop}
          rx={14}
          ry={14}
          fill="#0b1120"
          fillOpacity={0.55}
          stroke="#1e293b"
          strokeWidth={1.2}
          strokeDasharray="4 3"
        />
      </>
    );
  }

  const childTopY = pc.children[0].y;
  const firstChildX = pc.children[0].x;
  const lastChildX = pc.children[pc.children.length - 1].x;

  return (
    <>
      <line
        key={`${pc.card.id}-drop`}
        x1={pc.x}
        y1={parentBottomY}
        x2={pc.x}
        y2={junctionY}
        stroke="#475569"
        strokeWidth={1.6}
      />
      {pc.children.length > 1 && (
        <line
          key={`${pc.card.id}-bar`}
          x1={firstChildX}
          y1={junctionY}
          x2={lastChildX}
          y2={junctionY}
          stroke="#475569"
          strokeWidth={1.6}
        />
      )}
      {pc.children.map((child) => (
        <line
          key={`${pc.card.id}-to-${child.card.id}`}
          x1={child.x}
          y1={junctionY}
          x2={child.x}
          y2={childTopY}
          stroke="#475569"
          strokeWidth={1.6}
        />
      ))}
    </>
  );
}

export const RenderTree = React.memo(function RenderTree({
  positioned,
  selectedNodeId,
  onSelectNode,
  onToggleFolder,
}: {
  positioned: PositionedCard[];
  selectedNodeId: string | null;
  onSelectNode: (node: GraphNode | null) => void;
  onToggleFolder?: (folderId: string) => void;
}) {
  return (
    <>
      {positioned.map((pc) => (
        <g key={pc.card.id}>
          <SvgConnectors pc={pc} />
          <SvgCard
            pc={pc}
            selectedNodeId={selectedNodeId}
            onSelectNode={onSelectNode}
            onToggleFolder={onToggleFolder}
          />
          {pc.children.length > 0 && (
            <RenderTree
              positioned={pc.children}
              selectedNodeId={selectedNodeId}
              onSelectNode={onSelectNode}
              onToggleFolder={onToggleFolder}
            />
          )}
        </g>
      ))}
    </>
  );
});
