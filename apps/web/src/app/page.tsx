'use client';

import { useState } from 'react';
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
  const [pendingBinaryPath, setPendingBinaryPath] = useState<string | null>(null);

  const handleAnalyzeEntry = async (inputPath: string) => {
    if (isBinaryFilePath(inputPath)) {
      setPendingBinaryPath(inputPath);
      return;
    }
    if (viewMode === 'binary') setViewMode('map');
    await handleAnalyze(inputPath);
  };

  const handleConfirmBinary = async (mode: BinaryAuditMode) => {
    if (!pendingBinaryPath) return;
    const target = pendingBinaryPath;
    setPendingBinaryPath(null);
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

      <main className="flex flex-1 overflow-hidden">
        {graph && (
          <LeftSidebar
            graph={graph}
            leftTab={leftTab}
            onTabChange={setLeftTab}
            selectedNodeId={selectedNode?.id ?? null}
            onSelectNode={setSelectedNode}
          />
        )}

        <section className="flex-1 relative overflow-hidden">
          {!graph && !isAnalyzing && !error && <LandingHero />}
          {isAnalyzing && <LoadingState />}
          {error && <ErrorState message={error} onRetry={() => setError(null)} />}

          {graph && (
            <div className="absolute inset-0">
              {viewMode === 'map' && (
                <ArchitectureMap
                  nodes={graph.nodes}
                  edges={graph.edges}
                  selectedNodeId={selectedNode?.id ?? null}
                  onSelectNode={setSelectedNode}
                />
              )}
              {viewMode === 'graph' && (
                <GraphViewer
                  graph={graph}
                  onNodeSelect={setSelectedNode}
                  selectedNodeId={selectedNode?.id ?? null}
                />
              )}
              {viewMode === 'neural' && (
                <NeuralMapViewer
                  graph={graph}
                  selectedNodeId={selectedNode?.id ?? null}
                  onSelectNode={setSelectedNode}
                  isActive={true}
                />
              )}
              {viewMode === 'uml' && (
                <UmlDiagramViewer
                  graph={graph}
                  selectedNodeId={selectedNode?.id ?? null}
                  onSelectNode={setSelectedNode}
                />
              )}
              {viewMode === 'binary' && graph.binaryAudit && (
                <BinaryAuditView
                  report={graph.binaryAudit}
                  nodes={graph.nodes}
                  binaryPath={binaryTarget?.binaryPath ?? null}
                  binaryMode={binaryTarget?.mode ?? graph.binaryAudit.mode}
                  onOpenNeuralMap={() => setViewMode('neural')}
                />
              )}
            </div>
          )}
        </section>

        {selectedNode && graph && (
          <aside className="w-96 glass border-l border-indigo-900/20 overflow-y-auto flex-shrink-0 z-10">
            <NodeDetailPanel
              node={selectedNode}
              graph={graph}
              onSelectNode={setSelectedNode}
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
