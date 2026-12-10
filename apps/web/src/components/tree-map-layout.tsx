'use client';

import React from 'react';
import type { GraphNode } from '@analysoft/types';
import type { PositionedCard } from './tree-map-builder';
import { CARD_W, CARD_H, CONNECTOR_DROP } from './tree-map-builder';

export function SvgCard({
  pc,
  selectedNodeId,
  onSelectNode,
}: {
  pc: PositionedCard;
  selectedNodeId: string | null;
  onSelectNode: (node: GraphNode | null) => void;
}) {
  const { card, x, y } = pc;
  const isSelected = card.node ? selectedNodeId === card.node.id : false;
  const isFile = !card.isFolder;
  const cardLeft = x - CARD_W / 2;
  const title = card.label.length > 12 ? card.label.substring(0, 10) + '…' : card.label;
  const sharedFont = '"Inter", "Segoe UI", system-ui, sans-serif';

  return (
    <g
      id={`tree-card-${card.id.replace(/[^a-zA-Z0-9]/g, '-')}`}
      transform={`translate(${cardLeft}, ${y})`}
      onClick={(e) => { e.stopPropagation(); if (card.node) onSelectNode(card.node); }}
      style={{ cursor: isFile ? 'pointer' : 'default' }}
      filter={isSelected ? 'url(#glow-selected)' : undefined}
    >
      <rect
        width={CARD_W} height={CARD_H} rx={12} ry={12}
        fill={card.isFolder ? '#0f172a' : '#0b0f19'}
        stroke={isSelected ? '#6366f1' : card.borderColor}
        strokeWidth={isSelected ? 2.5 : 1.5}
      />
      <rect width={CARD_W} height={22} rx={12} ry={12} fill={card.borderColor} opacity={0.15} />
      <text x={CARD_W / 2} y={14} textAnchor="middle" fontSize={7.5} fontWeight="800"
        fontFamily={sharedFont} fill={card.borderColor} letterSpacing={0.8}>
        {card.categoryLabel.toUpperCase()}
      </text>
      <text x={CARD_W / 2} y={50} textAnchor="middle" fontSize={26}
        fontFamily='"Apple Color Emoji", "Noto Color Emoji", sans-serif'>
        {card.icon}
      </text>
      <text x={CARD_W / 2} y={72} textAnchor="middle" fontSize={10.5} fontWeight="700"
        fontFamily={sharedFont} fill="#f1f5f9" style={{ textRendering: 'geometricPrecision' }}>
        {title}
      </text>
      {isFile && (
        <text x={CARD_W / 2} y={88} textAnchor="middle" fontSize={8} fontWeight="600"
          fontFamily={sharedFont} fill={card.borderColor}>
          Salud {card.healthScore}%
        </text>
      )}
    </g>
  );
}

export function SvgConnectors({ pc }: { pc: PositionedCard }) {
  if (pc.children.length === 0) return null;

  const parentBottomY = pc.y + CARD_H;
  const junctionY = parentBottomY + CONNECTOR_DROP;
  const childTopY = pc.children[0].y;
  const firstChildX = pc.children[0].x;
  const lastChildX = pc.children[pc.children.length - 1].x;

  return (
    <>
      <line key={`${pc.card.id}-drop`} x1={pc.x} y1={parentBottomY} x2={pc.x} y2={junctionY}
        stroke="#4b5563" strokeWidth={1.5} />
      {pc.children.length > 1 && (
        <line key={`${pc.card.id}-bar`} x1={firstChildX} y1={junctionY} x2={lastChildX} y2={junctionY}
          stroke="#4b5563" strokeWidth={1.5} />
      )}
      {pc.children.map((child) => (
        <line key={`${pc.card.id}-to-${child.card.id}`}
          x1={child.x} y1={junctionY} x2={child.x} y2={childTopY}
          stroke="#4b5563" strokeWidth={1.5} />
      ))}
    </>
  );
}

export function RenderTree({
  positioned, selectedNodeId, onSelectNode,
}: {
  positioned: PositionedCard[];
  selectedNodeId: string | null;
  onSelectNode: (node: GraphNode | null) => void;
}) {
  return (
    <>
      {positioned.map((pc) => (
        <g key={pc.card.id}>
          <SvgConnectors pc={pc} />
          <SvgCard pc={pc} selectedNodeId={selectedNodeId} onSelectNode={onSelectNode} />
          {pc.children.length > 0 && (
            <RenderTree positioned={pc.children} selectedNodeId={selectedNodeId} onSelectNode={onSelectNode} />
          )}
        </g>
      ))}
    </>
  );
}
