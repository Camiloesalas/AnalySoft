'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  buildUmlModel,
  listAvailableGroups,
  serializeToMermaid,
  serializeToPlantUml,
  type UmlDiagramType,
  type UmlScopeMode,
} from '@analysoft/core';
import type { GraphNode, ProjectGraph } from '@analysoft/types';
import { downloadTextFile } from '@/components/binary/download-report';
import { UmlCodePane } from './UmlCodePane';
import { UmlSvgCanvas } from './UmlSvgCanvas';
import { UmlToolbar, type UmlPaneLayout } from './UmlToolbar';

interface UmlDiagramViewerProps {
  graph: ProjectGraph;
  selectedNodeId: string | null;
  onSelectNode: (node: GraphNode | null) => void;
}

export function UmlDiagramViewer({
  graph,
  selectedNodeId,
  onSelectNode,
}: UmlDiagramViewerProps) {
  const [diagramType, setDiagramType] = useState<UmlDiagramType>('component');
  const [scopeMode, setScopeMode] = useState<UmlScopeMode>('macro');
  const [packageFilter, setPackageFilter] = useState('');
  const [paneLayout, setPaneLayout] = useState<UmlPaneLayout>('split');
  const [zoom, setZoom] = useState(1);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const nodeMap = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph.nodes]);
  const availableGroups = useMemo(() => listAvailableGroups(graph.nodes), [graph.nodes]);
  const effectivePackageFilter =
    packageFilter && availableGroups.includes(packageFilter)
      ? packageFilter
      : (availableGroups[0] ?? '');

  const model = useMemo(
    () =>
      buildUmlModel(graph, {
        diagramType,
        scopeMode,
        packageFilter: effectivePackageFilter || null,
        focusNodeId: selectedNodeId,
      }),
    [graph, diagramType, scopeMode, effectivePackageFilter, selectedNodeId],
  );

  const plantUmlCode = useMemo(() => serializeToPlantUml(model), [model]);
  const mermaidCode = useMemo(() => serializeToMermaid(model), [model]);
  const safeBase = graph.meta.projectName.replace(/[^A-Za-z0-9._-]/g, '_') || 'project';

  const handleSelectEntity = (nodeId: string | null) => {
    const found = nodeId ? nodeMap.get(nodeId) : undefined;
    if (found) onSelectNode(found);
  };

  const handleExportSvg = () => {
    const svgEl = svgRef.current;
    if (svgEl) {
      downloadTextFile(`${safeBase}-${diagramType}.svg`, svgEl.outerHTML, 'image/svg+xml;charset=utf-8');
    }
  };

  const handleZoomChange = (delta: number) => {
    setZoom((z) => Math.min(2, Math.max(0.5, +(z + delta).toFixed(2))));
  };

  return (
    <div className="h-full flex flex-col bg-[#030712]">
      <UmlToolbar
        diagramType={diagramType}
        scopeMode={scopeMode}
        packageFilter={effectivePackageFilter}
        availableGroups={availableGroups}
        paneLayout={paneLayout}
        zoom={zoom}
        onDiagramTypeChange={setDiagramType}
        onScopeModeChange={setScopeMode}
        onPackageFilterChange={setPackageFilter}
        onPaneLayoutChange={setPaneLayout}
        onZoomChange={handleZoomChange}
        onExportPlantUml={() =>
          downloadTextFile(`${safeBase}-${diagramType}.puml`, plantUmlCode, 'text/plain;charset=utf-8')
        }
        onExportSvg={handleExportSvg}
      />

      <div className="flex-1 flex overflow-hidden">
        {paneLayout !== 'code' && (
          <div className={paneLayout === 'split' ? 'flex-1 min-w-0 overflow-hidden' : 'w-full overflow-hidden'}>
            <UmlSvgCanvas
              model={model}
              selectedNodeId={selectedNodeId}
              zoom={zoom}
              svgRef={svgRef}
              onSelectEntity={handleSelectEntity}
            />
          </div>
        )}
        {paneLayout !== 'diagram' && (
          <div className={paneLayout === 'split' ? 'w-[380px] shrink-0 overflow-hidden' : 'w-full overflow-hidden'}>
            <UmlCodePane
              projectName={graph.meta.projectName}
              plantUmlCode={plantUmlCode}
              mermaidCode={mermaidCode}
            />
          </div>
        )}
      </div>
    </div>
  );
}
