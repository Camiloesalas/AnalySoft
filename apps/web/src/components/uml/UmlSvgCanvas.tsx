'use client';

import React, { useMemo } from 'react';
import type { UmlModel } from '@analysoft/core';
import { computeStructuralUmlLayout, type PositionedUmlBox, type PositionedUmlEdge } from './uml-layout';
import { umlHealthAccent, UmlSequenceSvg } from './UmlSequenceSvg';

interface UmlSvgCanvasProps {
  model: UmlModel;
  selectedNodeId: string | null;
  zoom: number;
  svgRef: React.RefObject<SVGSVGElement | null>;
  onSelectEntity: (nodeId: string | null) => void;
}

function edgePathD(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  const [first, ...rest] = points;
  return `M ${first.x} ${first.y} ` + rest.map((p) => `L ${p.x} ${p.y}`).join(' ');
}

function StructuralEdge({ edge }: { edge: PositionedUmlEdge }) {
  const { relation, points } = edge;
  if (points.length < 2) return null;
  const stroke = relation.isCircular ? '#f43f5e' : relation.isLayerInversion ? '#f59e0b' : '#6366f1';
  const marker = relation.isCircular
    ? 'url(#uml-arrow-red)'
    : relation.isLayerInversion
      ? 'url(#uml-arrow-amber)'
      : 'url(#uml-arrow-indigo)';
  const mid = points[Math.floor(points.length / 2)];
  return (
    <g>
      <path
        d={edgePathD(points)}
        fill="none"
        stroke={stroke}
        strokeWidth={relation.isCircular ? 2 : 1.4}
        strokeDasharray={relation.isCircular || relation.isLayerInversion ? '5 4' : undefined}
        markerEnd={marker}
        opacity={0.85}
      />
      {relation.label && (
        <text x={mid.x} y={mid.y - 6} textAnchor="middle" fontSize="9" fill="#94a3b8" fontFamily="monospace">
          {relation.label.slice(0, 22)}
        </text>
      )}
    </g>
  );
}

function StructuralBox({
  box,
  isSelected,
  isClass,
  onSelect,
}: {
  box: PositionedUmlBox;
  isSelected: boolean;
  isClass: boolean;
  onSelect: () => void;
}) {
  const { entity, x, y, width, height } = box;
  const accent = umlHealthAccent(entity.healthScore);
  const members = isClass ? entity.members : entity.members.slice(0, 3);
  const headerH = 38;

  return (
    <g onClick={onSelect} className="cursor-pointer">
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={isClass ? 6 : 10}
        fill="#0f172a"
        stroke={isSelected ? '#38bdf8' : accent}
        strokeWidth={isSelected ? 2.4 : 1.4}
      />
      <rect x={x} y={y} width={width} height={headerH} rx={isClass ? 6 : 10} fill="#1e293b" />
      <line x1={x} y1={y + headerH} x2={x + width} y2={y + headerH} stroke={accent} strokeOpacity={0.45} />
      <text x={x + 10} y={y + 14} fontSize="8.5" fill="#94a3b8" fontFamily="monospace">
        {`<<${entity.stereotype}>>`}
      </text>
      <text x={x + 10} y={y + 29} fontSize="11" fontWeight="700" fill="#f8fafc" fontFamily="monospace">
        {entity.name.slice(0, 26)}
      </text>
      <text x={x + width - 10} y={y + 15} textAnchor="end" fontSize="9" fontWeight="700" fill={accent} fontFamily="monospace">
        {entity.healthScore}
      </text>
      {members.map((m, idx) => (
        <text
          key={`${entity.alias}-m-${idx}`}
          x={x + 10}
          y={y + headerH + 15 + idx * 15}
          fontSize="9.5"
          fill="#cbd5e1"
          fontFamily="monospace"
        >
          {`${isClass ? '+ ' : '• '}${m.slice(0, 30)}`}
        </text>
      ))}
      <text x={x + width - 10} y={y + height - 7} textAnchor="end" fontSize="8" fill="#64748b" fontFamily="monospace">
        {entity.loc} LOC
      </text>
    </g>
  );
}

export function UmlSvgCanvas({
  model,
  selectedNodeId,
  zoom,
  svgRef,
  onSelectEntity,
}: UmlSvgCanvasProps) {
  const structural = useMemo(
    () => (model.diagramType === 'sequence' ? null : computeStructuralUmlLayout(model)),
    [model],
  );

  const width =
    model.diagramType === 'sequence'
      ? Math.max(680, Math.min(12, model.entities.length) * 176 + 80)
      : (structural?.width ?? 680);
  const height =
    model.diagramType === 'sequence'
      ? Math.max(360, 110 + (model.sequenceSteps.length + 2) * 38)
      : (structural?.height ?? 420);

  return (
    <div className="w-full h-full overflow-auto bg-[#030712] p-4">
      <svg
        ref={svgRef}
        xmlns="http://www.w3.org/2000/svg"
        width={Math.round(width * zoom)}
        height={Math.round(height * zoom)}
        viewBox={`0 0 ${width} ${height}`}
        className="rounded-xl bg-[#070d1b] border border-indigo-500/20 shadow-xl"
      >
        <defs>
          <marker id="uml-arrow-indigo" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9" fill="none" stroke="#6366f1" strokeWidth="1.8" />
          </marker>
          <marker id="uml-arrow-red" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9" fill="none" stroke="#f43f5e" strokeWidth="1.8" />
          </marker>
          <marker id="uml-arrow-amber" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9" fill="none" stroke="#f59e0b" strokeWidth="1.8" />
          </marker>
        </defs>

        {model.diagramType === 'sequence' ? (
          <UmlSequenceSvg
            model={model}
            selectedNodeId={selectedNodeId}
            onSelectEntity={onSelectEntity}
          />
        ) : (
          <g>
            {structural?.edges.map((edge, idx) => (
              <StructuralEdge key={`e-${idx}`} edge={edge} />
            ))}
            {structural?.boxes.map((box) => (
              <StructuralBox
                key={box.entity.alias}
                box={box}
                isClass={model.diagramType === 'class'}
                isSelected={selectedNodeId === box.entity.originalNodeId}
                onSelect={() => onSelectEntity(box.entity.originalNodeId)}
              />
            ))}
          </g>
        )}
      </svg>
    </div>
  );
}
