'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { apiClient } from '@/lib/api';
import type { BinaryAuditMode, ProjectGraph, GraphNode } from '@analysoft/types';
import {
  extractMassiveStub,
  isAbortError,
  parseGraphResponse,
  type MassiveModalState,
  type RawAnalyzePayload,
} from './analysis-helpers';

interface BinaryTargetState {
  binaryPath: string;
  mode: BinaryAuditMode;
}

interface UseAnalysisReturn {
  graph: ProjectGraph | null;
  selectedNode: GraphNode | null;
  binaryTarget: BinaryTargetState | null;
  isAnalyzing: boolean;
  error: string | null;
  massiveModal: MassiveModalState | null;
  setSelectedNode: (node: GraphNode | null) => void;
  setError: (err: string | null) => void;
  closeMassiveModal: () => void;
  handleAnalyze: (projectPath: string) => Promise<void>;
  handleAnalyzeBinary: (binaryPath: string, mode: BinaryAuditMode) => Promise<boolean>;
}

function toErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'No se pudo conectar con el servidor API NestJS';
}

export function useAnalysis(): UseAnalysisReturn {
  const [graph, setGraph] = useState<ProjectGraph | null>(null);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [binaryTarget, setBinaryTarget] = useState<BinaryTargetState | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [massiveModal, setMassiveModal] = useState<MassiveModalState | null>(null);
  const requestSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const beginRequest = useCallback((): { id: number; signal: AbortSignal } => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const id = ++requestSeqRef.current;
    setIsAnalyzing(true);
    setError(null);
    setGraph(null);
    setSelectedNode(null);
    setBinaryTarget(null);
    return { id, signal: controller.signal };
  }, []);

  const finishIfCurrent = useCallback((id: number) => {
    if (id === requestSeqRef.current) setIsAnalyzing(false);
  }, []);

  const handleFailure = useCallback((id: number, err: unknown) => {
    if (id === requestSeqRef.current && !isAbortError(err)) setError(toErrorMessage(err));
  }, []);

  const handleAnalyze = useCallback(
    async (projectPath: string) => {
      const { id, signal } = beginRequest();
      try {
        const result = (await apiClient.analyze({ projectPath }, signal)) as RawAnalyzePayload;
        if (id !== requestSeqRef.current) return;
        const massive = extractMassiveStub(result);
        if (massive) {
          setMassiveModal(massive);
          return;
        }
        const parsed = parseGraphResponse(result);
        if (parsed) setGraph(parsed);
        else setError(result.error ?? 'Error desconocido al analizar el proyecto');
      } catch (err) {
        handleFailure(id, err);
      } finally {
        finishIfCurrent(id);
      }
    },
    [beginRequest, finishIfCurrent, handleFailure],
  );

  const handleAnalyzeBinary = useCallback(
    async (binaryPath: string, mode: BinaryAuditMode) => {
      const { id, signal } = beginRequest();
      try {
        const result = await apiClient.analyzeBinary(
          { binaryPath, mode, ownershipConfirmed: true },
          signal,
        );
        if (id !== requestSeqRef.current) return false;
        if (result.success && result.data) {
          setGraph(result.data);
          setBinaryTarget({ binaryPath, mode });
          return true;
        }
        setError(result.error ?? 'Error al auditar el ejecutable');
        return false;
      } catch (err) {
        handleFailure(id, err);
        return false;
      } finally {
        finishIfCurrent(id);
      }
    },
    [beginRequest, finishIfCurrent, handleFailure],
  );

  return {
    graph,
    selectedNode,
    binaryTarget,
    isAnalyzing,
    error,
    massiveModal,
    setSelectedNode,
    setError,
    closeMassiveModal: () => setMassiveModal(null),
    handleAnalyze,
    handleAnalyzeBinary,
  };
}
