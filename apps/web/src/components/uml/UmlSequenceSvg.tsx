'use client';

import React from 'react';
import type { UmlModel } from '@analysoft/core';

export function umlHealthAccent(score: number): string {
  if (score >= 80) return '#10b981';
  if (score >= 50) return '#f59e0b';
  return '#f43f5e';
}

export function UmlSequenceSvg({
  model,
  selectedNodeId,
  onSelectEntity,
}: {
  model: UmlModel;
  selectedNodeId: string | null;
  onSelectEntity: (nodeId: string | null) => void;
}) {
  const colW = 176;
  const topY = 24;
  const headerH = 44;
  const rowH = 38;
  const participants = model.entities.slice(0, 12);
  const xByAlias = new Map(participants.map((e, i) => [e.alias, 36 + i * colW + colW / 2]));
  const visibleSteps = model.sequenceSteps.filter(
    (s) => xByAlias.has(s.fromAlias) && xByAlias.has(s.toAlias),
  );
  const totalH = Math.max(320, topY + headerH + (visibleSteps.length + 2) * rowH);

  return (
    <g>
      {participants.map((entity) => {
        const cx = xByAlias.get(entity.alias)!;
        const accent = umlHealthAccent(entity.healthScore);
        const isSel = selectedNodeId === entity.originalNodeId;
        return (
          <g
            key={entity.alias}
            onClick={() => onSelectEntity(entity.originalNodeId)}
            className="cursor-pointer"
          >
            <line
              x1={cx}
              y1={topY + headerH}
              x2={cx}
              y2={totalH - 18}
              stroke="#334155"
              strokeWidth={1.3}
              strokeDasharray="5 5"
            />
            <rect
              x={cx - 72}
              y={topY}
              width={144}
              height={headerH}
              rx={8}
              fill="#1e293b"
              stroke={isSel ? '#38bdf8' : accent}
              strokeWidth={isSel ? 2.2 : 1.3}
            />
            <text x={cx} y={topY + 16} textAnchor="middle" fontSize="8.5" fill="#94a3b8" fontFamily="monospace">
              {`<<${entity.stereotype}>>`}
            </text>
            <text x={cx} y={topY + 32} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#f8fafc" fontFamily="monospace">
              {entity.name.slice(0, 18)}
            </text>
          </g>
        );
      })}
      {visibleSteps.map((step, idx) => {
        const x1 = xByAlias.get(step.fromAlias)!;
        const x2 = xByAlias.get(step.toAlias)!;
        const y = topY + headerH + 34 + idx * rowH;
        const color = step.isCircular ? '#f43f5e' : '#38bdf8';
        const isSelf = step.fromAlias === step.toAlias;
        return (
          <g key={`step-${step.order}`}>
            {isSelf ? (
              <path
                d={`M ${x1} ${y - 6} H ${x1 + 36} V ${y + 10} H ${x1 + 2}`}
                fill="none"
                stroke={color}
                strokeWidth={1.6}
                markerEnd={step.isCircular ? 'url(#uml-arrow-red)' : 'url(#uml-arrow-indigo)'}
              />
            ) : (
              <line
                x1={x1}
                y1={y}
                x2={x2}
                y2={y}
                stroke={color}
                strokeWidth={1.6}
                strokeDasharray={step.isCircular ? '5 3' : undefined}
                markerEnd={step.isCircular ? 'url(#uml-arrow-red)' : 'url(#uml-arrow-indigo)'}
              />
            )}
            <text
              x={isSelf ? x1 + 42 : (x1 + x2) / 2}
              y={y - 6}
              textAnchor={isSelf ? 'start' : 'middle'}
              fontSize="9.5"
              fill="#e2e8f0"
              fontFamily="monospace"
            >
              {`${step.order}. ${step.label.slice(0, 24)}`}
            </text>
          </g>
        );
      })}
    </g>
  );
}

