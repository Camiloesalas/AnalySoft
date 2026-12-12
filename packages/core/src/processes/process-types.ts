import type { ArchitectureLayer } from '@analysoft/types';

export interface ProjectProcess {
  /** Stable normalized slug (e.g. "login", "registro", "postulacion-vacante") */
  id: string;
  /** 1-based ordinal displayed in the Procesos navbar */
  index: number;
  /** Human-readable process title (e.g. "Login", "Registro", "Postulación Vacante") */
  name: string;
  /** Entrypoint node IDs that start this process */
  entryNodeIds: string[];
  /** All GraphNode IDs participating in this process (entries + downstream call chain + local siblings) */
  nodeIds: string[];
  /** Number of source files in this process */
  fileCount: number;
  /** Number of internal dependency edges inside this process */
  edgeCount: number;
  /** LOC-weighted health score (0–100) for this process only */
  healthScore: number;
  /** True if any internal dependency in this process is part of a cycle */
  hasCycles: boolean;
  /** Distinct architecture layers involved in this process */
  layers: Exclude<ArchitectureLayer, null>[];
}

export interface DiscoverProcessesOptions {
  /** Maximum number of processes to surface (default: 24) */
  maxProcesses?: number;
  /** Maximum downstream BFS depth from process entrypoints (default: 6) */
  maxDepth?: number;
}

