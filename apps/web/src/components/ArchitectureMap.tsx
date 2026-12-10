'use client';

import { useMemo, useRef, useState } from 'react';
import type { GraphNode } from '@analysoft/types';
import { MapControls, MapLegend } from './MapOverlay';
import { buildTree, layoutTree, getBounds } from './tree-map-builder';
import { RenderTree } from './tree-map-layout';

interface ArchitectureMapProps {
  nodes: GraphNode[];
  edges: { source: string; target: string }[];
  selectedNodeId: string | null;
  onSelectNode: (node: GraphNode | null) => void;
}

export function ArchitectureMap({ nodes, selectedNodeId, onSelectNode }: ArchitectureMapProps) {
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef<{ x: number; y: number } | null>(null);

  const treeCards = useMemo(() => buildTree(nodes), [nodes]);
  const positioned = useMemo(() => layoutTree(treeCards, 0, 0), [treeCards]);
  const bounds = useMemo(() => getBounds(positioned), [positioned]);

  const padding = 60;
  const svgWidth = bounds.maxX - bounds.minX + padding * 2;
  const svgHeight = bounds.maxY - bounds.minY + padding * 2;

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    setScale((s) => Math.min(3, Math.max(0.15, s - e.deltaY * 0.001)));
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    dragStart.current = { x: e.clientX - position.x, y: e.clientY - position.y };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !dragStart.current) return;
    setPosition({ x: e.clientX - dragStart.current.x, y: e.clientY - dragStart.current.y });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    dragStart.current = null;
  };

  return (
    <div
      className="relative w-full h-full bg-[#030712] overflow-hidden select-none"
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
    >
      <MapControls
        nodeCount={nodes.length}
        scale={scale}
        onZoomIn={() => setScale((s) => Math.min(3, s + 0.15))}
        onZoomOut={() => setScale((s) => Math.max(0.15, s - 0.15))}
        onReset={() => { setScale(1); setPosition({ x: 0, y: 0 }); }}
      />

      <MapLegend />

      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'center',
          paddingTop: 60,
        }}
      >
        <div
          style={{
            transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
            transformOrigin: 'top center',
          }}
        >
          <svg
            width={svgWidth}
            height={svgHeight}
            viewBox={`${bounds.minX - padding} ${bounds.minY - padding} ${svgWidth} ${svgHeight}`}
            xmlns="http://www.w3.org/2000/svg"
            textRendering="geometricPrecision"
            shapeRendering="crispEdges"
            style={{ fontFamily: '"Inter", "Segoe UI", system-ui, sans-serif' }}
          >
            <defs>
              <filter id="glow-selected" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feFlood floodColor="#6366f1" floodOpacity="0.35" result="color" />
                <feComposite in="color" in2="blur" operator="in" result="shadow" />
                <feMerge>
                  <feMergeNode in="shadow" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <RenderTree
              positioned={positioned}
              selectedNodeId={selectedNodeId}
              onSelectNode={onSelectNode}
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
