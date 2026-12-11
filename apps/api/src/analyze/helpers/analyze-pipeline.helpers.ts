import * as path from 'path';
import * as fs from 'fs';
import { Logger } from '@nestjs/common';
import micromatch from 'micromatch';
import type { AnalyzerConfig, GraphNode, ProjectGraph } from '@analysoft/types';
import { loadProjectConfig } from '../analyze-helpers';

function stripUndefined<T extends object>(obj?: Partial<T>): Partial<T> {
  return Object.fromEntries(
    Object.entries(obj ?? {}).filter(([, value]) => value !== undefined),
  ) as Partial<T>;
}

export function buildMergedConfig(
  projectPath: string,
  logger: Logger,
  config?: Partial<AnalyzerConfig>,
): AnalyzerConfig {
  const fileConfig = loadProjectConfig(projectPath, logger);
  return {
    ...fileConfig,
    ...config,
    ignore: [...(fileConfig?.ignore ?? []), ...(config?.ignore ?? [])],
    scoringWeights: {
      ...stripUndefined(fileConfig?.scoringWeights),
      ...stripUndefined(config?.scoringWeights),
    },
    layerOverrides: { ...(fileConfig?.layerOverrides ?? {}), ...(config?.layerOverrides ?? {}) },
    extendDefaults: config?.extendDefaults ?? fileConfig?.extendDefaults ?? true,
  };
}

export function applyLayerOverrides(
  nodes: GraphNode[],
  layerOverrides?: Record<string, string>,
): void {
  if (!layerOverrides) return;
  const entries = Object.entries(layerOverrides);
  if (entries.length === 0) return;

  for (const node of nodes) {
    for (const [glob, layer] of entries) {
      if (micromatch.isMatch(node.id, glob)) {
        node.layer = layer as GraphNode['layer'];
      }
    }
  }
}

export function resolveParentPackages(projectPath: string, packageJsonPaths: string[]): void {
  let dir = path.dirname(projectPath);
  for (let i = 0; i < 3; i++) {
    const parentPkg = path.join(dir, 'package.json').replace(/\\/g, '/');
    if (fs.existsSync(parentPkg) && !packageJsonPaths.includes(parentPkg)) {
      packageJsonPaths.push(parentPkg);
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  if (packageJsonPaths.length === 0) {
    packageJsonPaths.push(path.join(projectPath, 'package.json').replace(/\\/g, '/'));
  }
}

export function resolveProjectName(projectPath: string, packageJsonPaths: string[]): string {
  const fromBase = path.basename(projectPath);
  if (fromBase) return fromBase;

  for (const p of packageJsonPaths) {
    try {
      const name = JSON.parse(fs.readFileSync(p, 'utf-8')).name as string;
      if (name) return name;
    } catch {
      // skip unreadable package.json
    }
  }
  return 'unknown';
}

export function buildMassiveProjectStub(
  projectPath: string,
  totalFilesCount: number,
  threshold: number,
): ProjectGraph {
  return {
    schemaVersion: '1.0.0',
    meta: {
      projectName: path.basename(projectPath) || 'massive-project',
      generatedAt: new Date().toISOString(),
      detectedFrameworks: [],
      detectedArchitecture: 'unclassified',
      architectureConfidence: 0,
      overallHealthScore: 0,
      parseErrors: [],
    },
    isMassive: true,
    fileCount: totalFilesCount,
    threshold,
    requiresAuth: true,
    message:
      'Este repositorio supera el umbral local de seguridad. Excluye carpetas pesadas en .analyzerrc.json o ajusta MASSIVE_PROJECT_THRESHOLD en apps/api/.env para analizarlo localmente.',
    nodes: [],
    edges: [],
  } as unknown as ProjectGraph;
}

