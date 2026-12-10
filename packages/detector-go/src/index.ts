import * as path from 'path';
import * as fs from 'fs';
import micromatch from 'micromatch';
import type { GraphNode, ArchitectureLayer } from '@analysoft/types';

export interface GoFrameworkDetectionResult {
  isGin: boolean;
  isFiber: boolean;
  isEcho: boolean;
  isStdHttp: boolean;
  packageScope: string | null;
}

/**
 * Checks if a directory is a Go web project (Gin, Fiber, Echo, or std net/http).
 * Detection is based on go.mod dependencies.
 */
export function detectGoProject(goModPath: string): GoFrameworkDetectionResult {
  let content = '';
  try {
    content = fs.readFileSync(goModPath, 'utf-8').toLowerCase();
  } catch {
    return { isGin: false, isFiber: false, isEcho: false, isStdHttp: false, packageScope: null };
  }

  const isGin = content.includes('github.com/gin-gonic/gin');
  const isFiber = content.includes('github.com/gofiber/fiber');
  const isEcho = content.includes('github.com/labstack/echo');

  // If none of the above, check for standard net/http usage (any Go project with go.mod)
  const isStdHttp = !isGin && !isFiber && !isEcho;

  return {
    isGin,
    isFiber,
    isEcho,
    isStdHttp,
    packageScope: goModPath,
  };
}

interface ClassificationRule {
  patterns: string[];
  role: string;
  layer: ArchitectureLayer;
}

/**
 * Go projects organize by package convention, not by framework-imposed structure.
 * The detector relies on common Go community conventions for package naming.
 */
const CLASSIFICATION_RULES: ClassificationRule[] = [
  // Handlers / Controllers / Routes (presentation layer)
  { patterns: ['**/handler/**/*.go', '**/handlers/**/*.go', '**/controller/**/*.go', '**/controllers/**/*.go', '**/api/**/*.go', '**/routes/**/*.go', '**/router/**/*.go'], role: 'controller', layer: 'presentation' },
  // Models / Entities / Domain
  { patterns: ['**/model/**/*.go', '**/models/**/*.go', '**/entity/**/*.go', '**/entities/**/*.go', '**/domain/**/*.go'], role: 'entity', layer: 'domain' },
  // Services / Use-cases (application layer)
  { patterns: ['**/service/**/*.go', '**/services/**/*.go', '**/usecase/**/*.go', '**/usecases/**/*.go', '**/app/**/*.go'], role: 'service', layer: 'application' },
  // Repositories / Store / Database (infrastructure)
  { patterns: ['**/repository/**/*.go', '**/repositories/**/*.go', '**/store/**/*.go', '**/storage/**/*.go', '**/db/**/*.go', '**/database/**/*.go', '**/persistence/**/*.go'], role: 'repository', layer: 'infrastructure' },
  // Middleware
  { patterns: ['**/middleware/**/*.go', '**/middlewares/**/*.go'], role: 'middleware', layer: 'infrastructure' },
  // Config / Bootstrap
  { patterns: ['**/config/**/*.go', '**/configs/**/*.go', '**/cmd/**/*.go', '**/main.go'], role: 'bootstrap', layer: 'application' },
  // Internal packages (common Go pattern)
  { patterns: ['**/internal/**/*.go'], role: 'util', layer: 'application' },
  // Pkg (shared libraries in Go monorepos)
  { patterns: ['**/pkg/**/*.go'], role: 'util', layer: 'application' },
];

export function classifyGoNode(node: GraphNode): GraphNode {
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

export function classifyGoNodes(
  nodes: GraphNode[],
  packageScopePath: string,
): GraphNode[] {
  return nodes.map((node) => {
    if (node.packageScope !== packageScopePath) return node;
    return classifyGoNode(node);
  });
}
