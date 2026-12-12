'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GraphNode } from '@analysoft/types';
import { MapControls, MapLegend } from './MapOverlay';
import {
  buildTree,
  collectAllFolderIds,
  computeDefaultCollapsedDirs,
  getBounds,
  layoutTree,
} from './tree-map-builder';
import { RenderTree } from './tree-map-layout';

interface ArchitectureMapProps {
  nodes: GraphNode[];
  edges: { source: string; target: string }[];
  selectedNodeId: string | null;
  onSelectNode: (node: GraphNode | null) => void;
}

const SVG_PADDING = 72;
const ROOT_TOP_OFFSET = 76;

export function ArchitectureMap({ nodes, selectedNodeId, onSelectNode }: ArchitectureMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const [collapseState, setCollapseState] = useState<{
    nodesRef: GraphNode[];
    dirs: Set<string>;
  }>(() => ({
    nodesRef: nodes,
    dirs: computeDefaultCollapsedDirs(nodes),
  }));

  const collapsedDirs = useMemo(
    () =>
      collapseState.nodesRef === nodes
        ? collapseState.dirs
        : computeDefaultCollapsedDirs(nodes),
    [collapseState, nodes],
  );

  const treeCards = useMemo(() => buildTree(nodes, collapsedDirs), [nodes, collapsedDirs]);
  const positioned = useMemo(() => layoutTree(treeCards, 0, 0), [treeCards]);
  const bounds = useMemo(() => getBounds(positioned), [positioned]);

  const svgWidth = Math.max(320, bounds.maxX - bounds.minX + SVG_PADDING * 2);
  const svgHeight = Math.max(240, bounds.maxY - bounds.minY + SVG_PADDING * 2);
  const viewMinX = bounds.minX - SVG_PADDING;
  const viewMinY = bounds.minY - SVG_PADDING;
  const rootCard = positioned[0] ?? null;

  /**
   * Centers the camera directly on the root folder at a crisp readable scale so
   * large projects always start anchored on the root folder instead of drifting off-screen.
   */
  const focusOnRoot = useCallback(
    (preferredScale?: number) => {
      const el = containerRef.current;
      const vpW = el?.clientWidth || 1000;
      const vpH = el?.clientHeight || 640;

      // If the whole tree fits comfortably, fit it; otherwise keep a crisp readable zoom centered on root
      const fitScale = Math.min((vpW - 80) / svgWidth, (vpH - 130) / svgHeight, 1);
      const nextScale =
        preferredScale ?? (fitScale >= 0.72 ? fitScale : Math.max(0.85, Math.min(1, fitScale * 2)));

      const rootSvgX = (rootCard ? rootCard.x : bounds.minX) - viewMinX;
      const rootSvgY = (rootCard ? rootCard.y : bounds.minY) - viewMinY;

      setScale(nextScale);
      setPosition({
        x: Math.round(vpW / 2 - rootSvgX * nextScale),
        y: Math.round(ROOT_TOP_OFFSET - rootSvgY * nextScale),
      });
    },
    [bounds.minX, bounds.minY, rootCard, svgHeight, svgWidth, viewMinX, viewMinY],
  );

  const fitAll = useCallback(() => {
    const el = containerRef.current;
    const vpW = el?.clientWidth || 1000;
    const vpH = el?.clientHeight || 640;
    const fitScale = Math.max(0.15, Math.min(1.15, (vpW - 80) / svgWidth, (vpH - 140) / svgHeight));
    setScale(fitScale);
    setPosition({
      x: Math.round((vpW - svgWidth * fitScale) / 2),
      y: Math.round(Math.max(ROOT_TOP_OFFSET, (vpH - svgHeight * fitScale) / 2)),
    });
  }, [svgHeight, svgWidth]);

  const focusOnRootRef = useRef(focusOnRoot);
  useEffect(() => {
    focusOnRootRef.current = focusOnRoot;
  }, [focusOnRoot]);

  // Always start on the root folder when the project or active process changes
  useEffect(() => {
    const id = requestAnimationFrame(() => focusOnRootRef.current());
    return () => cancelAnimationFrame(id);
  }, [nodes]);

  const handleToggleFolder = useCallback(
    (folderId: string) => {
      setCollapseState((prev) => {
        const base =
          prev.nodesRef === nodes ? prev.dirs : computeDefaultCollapsedDirs(nodes);
        const next = new Set(base);
        if (next.has(folderId)) next.delete(folderId);
        else next.add(folderId);
        return { nodesRef: nodes, dirs: next };
      });
    },
    [nodes],
  );

  const handleExpandAll = useCallback(() => {
    setCollapseState({ nodesRef: nodes, dirs: new Set() });
  }, [nodes]);

  const handleCollapseAll = useCallback(() => {
    setCollapseState({ nodesRef: nodes, dirs: collectAllFolderIds(nodes) });
  }, [nodes]);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const el = containerRef.current;
    const rect = el?.getBoundingClientRect();
    const cursorX = rect ? e.clientX - rect.left : 0;
    const cursorY = rect ? e.clientY - rect.top : 0;

    setScale((prevScale) => {
      const nextScale = Math.min(3, Math.max(0.15, prevScale * (e.deltaY < 0 ? 1.1 : 0.91)));
      const ratio = nextScale / prevScale;
      setPosition((pos) => ({
        x: cursorX - (cursorX - pos.x) * ratio,
        y: cursorY - (cursorY - pos.y) * ratio,
      }));
      return nextScale;
    });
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
      ref={containerRef}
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
        hasCollapsedFolders={collapsedDirs.size > 0}
        onZoomIn={() => setScale((s) => Math.min(3, s * 1.18))}
        onZoomOut={() => setScale((s) => Math.max(0.15, s * 0.85))}
        onFocusRoot={() => focusOnRoot(0.95)}
        onFitAll={fitAll}
        onExpandAll={handleExpandAll}
        onCollapseAll={handleCollapseAll}
      />

      <MapLegend />

      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
          transformOrigin: '0 0',
        }}
      >
        <svg
          width={svgWidth}
          height={svgHeight}
          viewBox={`${viewMinX} ${viewMinY} ${svgWidth} ${svgHeight}`}
          xmlns="http://www.w3.org/2000/svg"
          textRendering="geometricPrecision"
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
            onToggleFolder={handleToggleFolder}
          />
        </svg>
      </div>
    </div>
  );
}
