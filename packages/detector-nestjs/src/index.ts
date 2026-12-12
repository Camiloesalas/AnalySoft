import * as path from 'path';
import * as fs from 'fs';
import type { GraphNode, ArchitectureLayer, NestjsFrameworkRole } from '@analysoft/types';

export interface NestjsDetectionResult {
  isNestjs: boolean;
  packageScope: string | null;
}

/**
 * Checks if a packageScope directory is a NestJS project.
 */
export function detectNestjsProject(
  packageJsonPath: string,
): NestjsDetectionResult {
  const dir = path.dirname(packageJsonPath);

  let pkg: Record<string, unknown> = {};
  try {
    pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
  } catch {
    return { isNestjs: false, packageScope: null };
  }

  const deps = {
    ...(pkg.dependencies as Record<string, string> | undefined ?? {}),
    ...(pkg.devDependencies as Record<string, string> | undefined ?? {}),
  };

  const hasNestCore = '@nestjs/core' in deps;
  if (!hasNestCore) return { isNestjs: false, packageScope: null };

  // Check for main.ts with NestFactory.create or a .module.ts in src/
  const mainTsPath = path.join(dir, 'src', 'main.ts');
  let hasNestFactory = false;
  if (fs.existsSync(mainTsPath)) {
    const content = fs.readFileSync(mainTsPath, 'utf-8');
    hasNestFactory = content.includes('NestFactory.create');
  }

  const srcDir = path.join(dir, 'src');
  let hasAppModule = false;
  if (fs.existsSync(srcDir)) {
    const files = fs.readdirSync(srcDir);
    hasAppModule = files.some((f) => f.endsWith('.module.ts'));
  }

  if (!hasNestFactory && !hasAppModule) {
    return { isNestjs: false, packageScope: null };
  }

  return { isNestjs: true, packageScope: packageJsonPath };
}

interface NestjsRule {
  suffix: string;
  role: NestjsFrameworkRole;
  layer: ArchitectureLayer;
}

// NestJS classifies by file suffix rather than folder location
const NESTJS_RULES: NestjsRule[] = [
  { suffix: 'main.ts', role: 'bootstrap', layer: 'application' },
  { suffix: '.module.ts', role: 'module', layer: 'application' },
  { suffix: '.controller.ts', role: 'controller', layer: 'presentation' },
  { suffix: '.service.ts', role: 'service', layer: 'application' },
  { suffix: '.repository.ts', role: 'repository', layer: 'infrastructure' },
  { suffix: '.entity.ts', role: 'entity', layer: 'domain' },
  { suffix: '.table.ts', role: 'entity', layer: 'domain' },
  { suffix: '.core.ts', role: 'entity', layer: 'domain' },
  { suffix: '.dto.ts', role: 'dto', layer: 'presentation' },
  { suffix: '.guard.ts', role: 'guard', layer: 'infrastructure' },
  { suffix: '.interceptor.ts', role: 'interceptor', layer: 'infrastructure' },
  { suffix: '.pipe.ts', role: 'pipe', layer: 'infrastructure' },
  { suffix: '.filter.ts', role: 'filter', layer: 'infrastructure' },
  { suffix: '.strategy.ts', role: 'strategy', layer: 'infrastructure' },
];

/**
 * Classifies a single node's frameworkRole and layer by NestJS file suffix.
 */
export function classifyNestjsNode(node: GraphNode): GraphNode {
  const filename = path.basename(node.id);

  for (const rule of NESTJS_RULES) {
    if (filename === rule.suffix || filename.endsWith(rule.suffix)) {
      node.frameworkRole = rule.role;
      node.layer = rule.layer;
      return node;
    }
  }

  node.frameworkRole = 'unclassified';
  node.layer = null;
  return node;
}

/**
 * Classifies all nodes that belong to a NestJS packageScope.
 * Mutates nodes in place and returns them.
 */
export function classifyNestjsNodes(
  nodes: GraphNode[],
  packageScopePath: string,
): GraphNode[] {
  return nodes.map((node) => {
    // Classify if node belongs to this scope, or has no scope (subdirectory analysis)
    if (node.packageScope !== packageScopePath && node.packageScope !== null) return node;
    return classifyNestjsNode(node);
  });
}
