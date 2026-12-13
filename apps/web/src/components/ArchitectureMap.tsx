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
  const viewportRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const livePosRef = useRef({ x: 0, y: 0 });
  const scaleRef = useRef(1);
  const dragRafRef = useRef<number | null>(null);

  useEffect(() => {
    livePosRef.current = position;
    scaleRef.current = scale;
  }, [position, scale]);

  useEffect(() => {
    return () => {
      if (dragRafRef.current !== null) cancelAnimationFrame(dragRafRef.current);
    };
  }, []);
  const [collapseState, setCollapseState] = useState<{
    nodesRef: GraphNode[];
    dirs: Set<string>;
  }>(() => ({
    nodesRef: nodes,
    dirs: computeDefaultCollapsedDirs(),
  }));

  const collapsedDirs = useMemo(
    () =>
      collapseState.nodesRef === nodes
        ? collapseState.dirs
        : computeDefaultCollapsedDirs(),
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
  const rootSvgX = (rootCard ? rootCard.x : bounds.minX) - viewMinX;
  const rootSvgY = (rootCard ? rootCard.y : bounds.minY) - viewMinY;

  const computeRootCenteredPosition = useCallback(
    (targetScale: number) => {
      const el = containerRef.current;
      const vpW = el?.clientWidth || 1000;
      return {
        x: Math.round(vpW / 2 - rootSvgX * targetScale),
        y: Math.round(ROOT_TOP_OFFSET - rootSvgY * targetScale),
      };
    },
    [rootSvgX, rootSvgY],
  );

  /**
   * Centers the camera directly on the root folder at a crisp readable scale so
   * large projects always start anchored on the root folder instead of drifting off-screen.
   */
  const focusOnRoot = useCallback(
    (preferredScale?: number) => {
      const el = containerRef.current;
      const vpW = el?.clientWidth || 1000;
      const vpH = el?.clientHeight || 640;

      // If the whole tree fits comfortably, fit it; otherwise keep a crisp readable 90% zoom centered on root
      const fitScale = Math.min((vpW - 80) / svgWidth, (vpH - 130) / svgHeight, 1);
      const nextScale = preferredScale ?? (fitScale >= 0.72 ? fitScale : 0.9);

      setScale(nextScale);
      setPosition(computeRootCenteredPosition(nextScale));
    },
    [computeRootCenteredPosition, svgHeight, svgWidth],
  );

  const fitAll = useCallback(() => {
    const el = containerRef.current;
    const vpW = el?.clientWidth || 1000;
    const vpH = el?.clientHeight || 640;
    const fitScale = Math.max(0.08, Math.min(1.15, (vpW - 80) / svgWidth, (vpH - 140) / svgHeight));
    setScale(fitScale);
    setPosition(computeRootCenteredPosition(fitScale));
  }, [computeRootCenteredPosition, svgHeight, svgWidth]);

  const handleZoomOut = useCallback(() => {
    setScale((prevScale) => {
      const nextScale = Math.max(0.08, prevScale * 0.84);
      setPosition(computeRootCenteredPosition(nextScale));
      return nextScale;
    });
  }, [computeRootCenteredPosition]);

  const handleZoomIn = useCallback(() => {
    const el = containerRef.current;
    const cx = (el?.clientWidth || 1000) / 2;
    const cy = (el?.clientHeight || 640) / 2;
    setScale((prevScale) => {
      const nextScale = Math.min(3, prevScale * 1.18);
      const ratio = nextScale / prevScale;
      setPosition((pos) => ({
        x: Math.round(cx - (cx - pos.x) * ratio),
        y: Math.round(cy - (cy - pos.y) * ratio),
      }));
      return nextScale;
    });
  }, []);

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
          prev.nodesRef === nodes ? prev.dirs : computeDefaultCollapsedDirs();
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
    const isZoomingOut = e.deltaY > 0;
    const el = containerRef.current;
    const rect = el?.getBoundingClientRect();
    const cursorX = rect ? e.clientX - rect.left : 0;
    const cursorY = rect ? e.clientY - rect.top : 0;

    setScale((prevScale) => {
      const nextScale = isZoomingOut
        ? Math.max(0.08, prevScale * 0.9)
        : Math.min(3, prevScale * 1.1);

      if (isZoomingOut) {
        // Keep root folder centered whenever zooming out so the map never drifts off-screen
        setPosition(computeRootCenteredPosition(nextScale));
      } else {
        const ratio = nextScale / prevScale;
        setPosition((pos) => ({
          x: cursorX - (cursorX - pos.x) * ratio,
          y: cursorY - (cursorY - pos.y) * ratio,
        }));
      }
      return nextScale;
    });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    dragStart.current = { x: e.clientX - livePosRef.current.x, y: e.clientY - livePosRef.current.y };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !dragStart.current) return;
    livePosRef.current = {
      x: e.clientX - dragStart.current.x,
      y: e.clientY - dragStart.current.y,
    };
    if (dragRafRef.current === null) {
      dragRafRef.current = requestAnimationFrame(() => {
        dragRafRef.current = null;
        if (viewportRef.current) {
          viewportRef.current.style.transform = `translate(${livePosRef.current.x}px, ${livePosRef.current.y}px) scale(${scaleRef.current})`;
        }
      });
    }
  };

  const handleMouseUp = () => {
    if (!isDragging) return;
    if (dragRafRef.current !== null) {
      cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = null;
    }
    setIsDragging(false);
    dragStart.current = null;
    setPosition({ ...livePosRef.current });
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
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onFocusRoot={() => focusOnRoot(0.95)}
        onFitAll={fitAll}
        onExpandAll={handleExpandAll}
        onCollapseAll={handleCollapseAll}
      />

      <MapLegend />

      <div
        ref={viewportRef}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
          transformOrigin: '0 0',
          willChange: isDragging ? 'transform' : undefined,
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
