import type { GraphNode, ProjectGraph } from '@analysoft/types';

export interface MassiveModalState {
  isOpen: boolean;
  fileCount: number;
  threshold: number;
  message: string;
}

export interface RawAnalyzePayload {
  success?: boolean;
  data?: ProjectGraph;
  nodes?: GraphNode[];
  error?: string;
  isMassive?: boolean;
  requiresAuth?: boolean;
  fileCount?: number;
  threshold?: number;
  message?: string;
}

export function isAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === 'AbortError';
}

export function parseMassiveResponse(result: RawAnalyzePayload): MassiveModalState {
  return {
    isOpen: true,
    fileCount: result.fileCount ?? 25001,
    threshold: result.threshold ?? 25000,
    message:
      result.message ??
      'Este repositorio supera el umbral local configurado. Agrega carpetas a ignore en .analyzerrc.json o sube MASSIVE_PROJECT_THRESHOLD en apps/api/.env.',
  };
}

export function extractMassiveStub(result: RawAnalyzePayload): MassiveModalState | null {
  const payload = (result.data as unknown as RawAnalyzePayload | undefined) ?? result;
  return payload.isMassive && payload.requiresAuth ? parseMassiveResponse(payload) : null;
}

export function parseGraphResponse(result: RawAnalyzePayload): ProjectGraph | null {
  if (result.success && result.data) return result.data;
  if (result.nodes) return result as unknown as ProjectGraph;
  return null;
}

