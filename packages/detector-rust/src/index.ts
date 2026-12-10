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

/**
 * Checks if a project directory is a Rust web project (Cargo.toml with web frameworks).
 */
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
  // Handlers / Controllers / Routes / API
  { patterns: ['**/handlers/**/*.rs', '**/controllers/**/*.rs', '**/routes/**/*.rs', '**/api/**/*.rs', '**/endpoints/**/*.rs'], role: 'controller', layer: 'presentation' },
  // Models / Entities / Domain
  { patterns: ['**/models/**/*.rs', '**/entities/**/*.rs', '**/domain/**/*.rs'], role: 'entity', layer: 'domain' },
  // Services / UseCases
  { patterns: ['**/services/**/*.rs', '**/use_cases/**/*.rs'], role: 'service', layer: 'application' },
  // Repositories / Db / Storage / Persistence
  { patterns: ['**/repositories/**/*.rs', '**/db/**/*.rs', '**/storage/**/*.rs', '**/persistence/**/*.rs'], role: 'repository', layer: 'infrastructure' },
  // Middleware
  { patterns: ['**/middleware/**/*.rs', '**/middlewares/**/*.rs'], role: 'middleware', layer: 'infrastructure' },
  // DTOs / Schema
  { patterns: ['**/dtos/**/*.rs', '**/dto/**/*.rs', '**/schema/**/*.rs'], role: 'dto', layer: 'presentation' },
  // Entrypoints / Bootstrap
  { patterns: ['**/src/main.rs', '**/src/lib.rs'], role: 'bootstrap', layer: 'application' },
];

/**
 * Classifies a single Rust node based on Rust web application conventions.
 */
export function classifyRustNode(node: GraphNode): GraphNode {
  for (const rule of CLASSIFICATION_RULES) {
    if (micromatch.isMatch(node.id, rule.patterns, { dot: true })) {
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
 * Classifies all Rust nodes belonging to a packageScope.
 */
export function classifyRustNodes(
  nodes: GraphNode[],
  packageScopePath: string,
): GraphNode[] {
  return nodes.map((node) => {
    if (node.packageScope !== packageScopePath) return node;
    return classifyRustNode(node);
  });
}
