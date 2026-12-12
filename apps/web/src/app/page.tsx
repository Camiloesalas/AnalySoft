'use client';

import { useMemo, useState } from 'react';
import { discoverProjectProcesses, sliceGraphForProcess } from '@analysoft/core';
import type { BinaryAuditMode } from '@analysoft/types';
import { GraphViewer } from '@/components/GraphViewer';
import { ArchitectureMap } from '@/components/ArchitectureMap';
import { NeuralMapViewer } from '@/components/neural/NeuralMapViewer';
import { UmlDiagramViewer } from '@/components/uml/UmlDiagramViewer';
import { BinaryAuditView } from '@/components/binary/BinaryAuditView';
import { BinaryOwnershipModal } from '@/components/binary/BinaryOwnershipModal';
import { isBinaryFilePath } from '@/components/binary/binary-path-utils';
import { NodeDetailPanel } from '@/components/NodeDetailPanel';
import { HeaderBar, type ViewMode } from '@/components/HeaderBar';
import { ProcessNavBar } from '@/components/ProcessNavBar';
import { MassiveProjectModal } from '@/components/MassiveProjectModal';
import { ErrorState, LandingHero, LeftSidebar, LoadingState } from '@/components/PageStates';
import { useAnalysis } from '@/hooks/useAnalysis';

type LeftTab = 'metrics' | 'tree';

export default function HomePage() {
  const {
    graph,
    selectedNode,
    binaryTarget,
    isAnalyzing,
    error,
    massiveModal,
    setSelectedNode,
    setError,
    closeMassiveModal,
    handleAnalyze,
    handleAnalyzeBinary,
  } = useAnalysis();

  const [viewMode, setViewMode] = useState<ViewMode>('map');
  const [leftTab, setLeftTab] = useState<LeftTab>('metrics');
  const [isLeftPanelOpen, setIsLeftPanelOpen] = useState(true);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);
  const [pendingBinaryPath, setPendingBinaryPath] = useState<string | null>(null);
  const [selectedProcessId, setSelectedProcessId] = useState<string | null>(null);

  const processes = useMemo(
    () => (graph ? discoverProjectProcesses(graph) : []),
    [graph],
  );

  const selectedProcess = useMemo(
    () => (selectedProcessId ? (processes.find((p) => p.id === selectedProcessId) ?? null) : null),
    [processes, selectedProcessId],
  );

  const activeGraph = useMemo(
    () => (graph && selectedProcess ? sliceGraphForProcess(graph, selectedProcess) : graph),
    [graph, selectedProcess],
  );

  const activeSelectedNode = useMemo(() => {
    if (!selectedNode || !activeGraph) return null;
    return activeGraph.nodes.some((n) => n.id === selectedNode.id) ? selectedNode : null;
  }, [selectedNode, activeGraph]);

  const handleAnalyzeEntry = async (inputPath: string) => {
    if (isBinaryFilePath(inputPath)) {
      setPendingBinaryPath(inputPath);
      return;
    }
    setSelectedProcessId(null);
    if (viewMode === 'binary') setViewMode('map');
    await handleAnalyze(inputPath);
  };

  const handleConfirmBinary = async (mode: BinaryAuditMode) => {
    if (!pendingBinaryPath) return;
    const target = pendingBinaryPath;
    setPendingBinaryPath(null);
    setSelectedProcessId(null);
    const ok = await handleAnalyzeBinary(target, mode);
    if (ok) setViewMode('binary');
  };

  return (
    <div className="flex flex-col h-screen bg-[var(--color-surface-0)] overflow-hidden">
      <HeaderBar
        onAnalyze={handleAnalyzeEntry}
        isLoading={isAnalyzing}
        graph={graph}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      />

      {graph && processes.length > 0 && (
        <ProcessNavBar
          processes={processes}
          selectedProcessId={selectedProcess?.id ?? null}
          onSelectProcess={setSelectedProcessId}
          totalFilesCount={graph.nodes.length}
        />
      )}

      <main className="flex flex-1 overflow-hidden">
        {activeGraph && isLeftPanelOpen && (
          <LeftSidebar
            graph={activeGraph}
            leftTab={leftTab}
            onTabChange={setLeftTab}
            selectedNodeId={activeSelectedNode?.id ?? null}
            onSelectNode={setSelectedNode}
            onCollapse={() => setIsLeftPanelOpen(false)}
          />
        )}

        <section className="flex-1 relative overflow-hidden">
          {activeGraph && !isLeftPanelOpen && (
            <button
              id="left-sidebar-expand"
              type="button"
              onClick={() => setIsLeftPanelOpen(true)}
              aria-label="Mostrar panel de salud y sugerencias"
              title="Abrir panel de salud, sugerencias y estructura"
              className="absolute top-1/2 -translate-y-1/2 left-2 z-30 glass rounded-r-xl rounded-l-md px-2.5 py-2.5 border border-indigo-500/35 text-xs font-semibold text-indigo-200 hover:text-white hover:bg-indigo-600/30 shadow-xl flex items-center gap-1.5 transition-all"
            >
              <span>»</span>
              <span>📊</span>
              <span className="font-mono text-[11px]">{activeGraph.meta.overallHealthScore}</span>
            </button>
          )}

          {activeSelectedNode && activeGraph && !isRightPanelOpen && (
            <button
              id="right-sidebar-expand"
              type="button"
              onClick={() => setIsRightPanelOpen(true)}
              aria-label="Mostrar información del componente seleccionado"
              title={`Abrir detalle de ${activeSelectedNode.id}`}
              className="absolute top-1/2 -translate-y-1/2 right-2 z-30 glass rounded-l-xl rounded-r-md px-2.5 py-2.5 border border-purple-500/35 text-xs font-semibold text-purple-200 hover:text-white hover:bg-purple-600/30 shadow-xl flex items-center gap-1.5 max-w-[190px] transition-all"
            >
              <span>«</span>
              <span className="truncate font-mono text-[11px]">
                {activeSelectedNode.id.split('/').pop() ?? activeSelectedNode.id}
              </span>
            </button>
          )}

          {!graph && !isAnalyzing && !error && <LandingHero />}
          {isAnalyzing && <LoadingState />}
          {error && <ErrorState message={error} onRetry={() => setError(null)} />}

          {activeGraph && (
            <div className="absolute inset-0">
              {viewMode === 'map' && (
                <ArchitectureMap
                  nodes={activeGraph.nodes}
                  edges={activeGraph.edges}
                  selectedNodeId={activeSelectedNode?.id ?? null}
                  onSelectNode={setSelectedNode}
                />
              )}
              {viewMode === 'graph' && (
                <GraphViewer
                  graph={activeGraph}
                  onNodeSelect={setSelectedNode}
                  selectedNodeId={activeSelectedNode?.id ?? null}
                />
              )}
              {viewMode === 'neural' && (
                <NeuralMapViewer
                  graph={activeGraph}
                  selectedNodeId={activeSelectedNode?.id ?? null}
                  onSelectNode={setSelectedNode}
                  isActive={true}
                />
              )}
              {viewMode === 'uml' && (
                <UmlDiagramViewer
                  graph={activeGraph}
                  selectedNodeId={activeSelectedNode?.id ?? null}
                  onSelectNode={setSelectedNode}
                />
              )}
              {viewMode === 'binary' && activeGraph.binaryAudit && (
                <BinaryAuditView
                  report={activeGraph.binaryAudit}
                  nodes={activeGraph.nodes}
                  binaryPath={binaryTarget?.binaryPath ?? null}
                  binaryMode={binaryTarget?.mode ?? activeGraph.binaryAudit.mode}
                  onOpenNeuralMap={() => setViewMode('neural')}
                />
              )}
            </div>
          )}
        </section>

        {activeSelectedNode && activeGraph && isRightPanelOpen && (
          <aside className="w-96 glass border-l border-indigo-900/20 overflow-y-auto flex-shrink-0 z-10">
            <NodeDetailPanel
              node={activeSelectedNode}
              graph={activeGraph}
              onSelectNode={setSelectedNode}
              onHide={() => setIsRightPanelOpen(false)}
              onClose={() => setSelectedNode(null)}
            />
          </aside>
        )}
      </main>

      {pendingBinaryPath && (
        <BinaryOwnershipModal
          key={pendingBinaryPath}
          binaryPath={pendingBinaryPath}
          onCancel={() => setPendingBinaryPath(null)}
          onConfirm={handleConfirmBinary}
        />
      )}

      {massiveModal && (
        <MassiveProjectModal
          isOpen={massiveModal.isOpen}
          fileCount={massiveModal.fileCount}
          threshold={massiveModal.threshold}
          message={massiveModal.message}
          onClose={closeMassiveModal}
        />
      )}
    </div>
  );
}
