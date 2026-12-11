import * as path from 'path';
import * as fs from 'fs';
import micromatch from 'micromatch';
import type { GraphNode, ArchitectureLayer } from '@analysoft/types';

export interface RustFrameworkDetectionResult {
  isActix: boolean;
  isAxum: boolean;
  isRocket: boolean;
  isWarp: boolean;
  packageScope: string | null;
}

export function detectRustProject(cargoTomlPath: string): RustFrameworkDetectionResult {
  let content = '';
  try {
    content = fs.readFileSync(cargoTomlPath, 'utf-8').toLowerCase();
  } catch {
    // Cargo.toml unreadable; return default empty detection
  }

  const isActix = content.includes('actix-web');
  const isAxum = content.includes('axum');
  const isRocket = content.includes('rocket');
  const isWarp = content.includes('warp');

  return {
    isActix,
    isAxum,
    isRocket,
    isWarp,
    packageScope: cargoTomlPath,
  };
}

interface ClassificationRule {
  patterns: string[];
  role: string;
  layer: ArchitectureLayer;
}

const CLASSIFICATION_RULES: ClassificationRule[] = [
  // Web Handlers / Controllers / Routes / API
  { patterns: ['**/handlers/**/*.rs', '**/controllers/**/*.rs', '**/routes/**/*.rs', '**/api/**/*.rs', '**/endpoints/**/*.rs'], role: 'controller', layer: 'presentation' },
  // CLI / TUI / Commands
  { patterns: ['**/cli/**/*.rs', 'cli/**/*.rs', '**/commands/**/*.rs', '**/cmd/**/*.rs', '**/bin/**/*.rs'], role: 'cli', layer: 'presentation' },
  { patterns: ['**/tui/**/*.rs', 'tui/**/*.rs', '**/ui/**/*.rs', '**/widgets/**/*.rs'], role: 'tui', layer: 'presentation' },
  // Hooks / Plugins
  { patterns: ['**/plugins/**/*.rs', '**/hooks/**/*.rs'], role: 'plugin', layer: 'application' },
  // Parsers / Analyzers
  { patterns: ['**/parser*/**/*.rs', '**/*parser*.rs'], role: 'parser', layer: 'application' },
  // Models / Entities / Domain / Core
  { patterns: ['**/models/**/*.rs', '**/entities/**/*.rs', '**/domain/**/*.rs', '**/core/**/*.rs', '**/types/**/*.rs'], role: 'entity', layer: 'domain' },
  // Services / UseCases / Engine
  { patterns: ['**/services/**/*.rs', '**/use_cases/**/*.rs', '**/engine/**/*.rs'], role: 'service', layer: 'application' },
  // Repositories / Db / Storage / Persistence / Adapters / Config
  { patterns: ['**/repositories/**/*.rs', '**/db/**/*.rs', '**/storage/**/*.rs', '**/persistence/**/*.rs'], role: 'repository', layer: 'infrastructure' },
  { patterns: ['**/adapters/**/*.rs', '**/clients/**/*.rs', '**/io/**/*.rs', '**/network/**/*.rs'], role: 'adapter', layer: 'infrastructure' },
  { patterns: ['**/config/**/*.rs', '**/*config*.rs'], role: 'config', layer: 'infrastructure' },
  // Middleware
  { patterns: ['**/middleware/**/*.rs', '**/middlewares/**/*.rs'], role: 'middleware', layer: 'infrastructure' },
  // DTOs / Schema
  { patterns: ['**/dtos/**/*.rs', '**/dto/**/*.rs', '**/schema/**/*.rs'], role: 'dto', layer: 'presentation' },
  // Entrypoints / Bootstrap
  { patterns: ['**/src/main.rs', 'src/main.rs', '**/src/lib.rs', 'src/lib.rs'], role: 'bootstrap', layer: 'application' },
];

export function classifyRustNode(node: GraphNode): GraphNode {
  for (const rule of CLASSIFICATION_RULES) {
    if (micromatch.isMatch(node.id, rule.patterns, { dot: true, nocase: true })) {
      node.frameworkRole = rule.role;
      node.layer = rule.layer;
      return node;
    }
  }

  node.frameworkRole = 'unclassified';
  node.layer = null;
  return node;
}

export function classifyRustNodes(
  nodes: GraphNode[],
  packageScopePath: string,
): GraphNode[] {
  const normalizedScope = packageScopePath.replace(/\\/g, '/');
  return nodes.map((node) => {
    if (node.language !== 'rs') return node;
    if (node.packageScope && node.packageScope.replace(/\\/g, '/') !== normalizedScope) {
      // Allow classifying .rs files whose scope was shadowed by a non-Cargo manifest
      if (node.packageScope.endsWith('Cargo.toml')) return node;
    }
    return classifyRustNode(node);
  });
}
