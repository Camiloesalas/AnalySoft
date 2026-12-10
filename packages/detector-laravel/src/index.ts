import * as path from 'path';
import * as fs from 'fs';
import micromatch from 'micromatch';
import type { GraphNode, ArchitectureLayer } from '@analysoft/types';

export interface LaravelDetectionResult {
  isLaravel: boolean;
  packageScope: string | null;
}

/**
 * Checks if a directory is a Laravel project.
 */
export function detectLaravelProject(
  composerJsonPath: string,
): LaravelDetectionResult {
  const dir = path.dirname(composerJsonPath);

  let composer: Record<string, unknown> = {};
  try {
    composer = JSON.parse(fs.readFileSync(composerJsonPath, 'utf-8'));
  } catch {
    return { isLaravel: false, packageScope: null };
  }

  const req = {
    ...(composer.require as Record<string, string> | undefined ?? {}),
    ...(composer['require-dev'] as Record<string, string> | undefined ?? {}),
  };

  const hasLaravelDep = 'laravel/framework' in req;
  const hasArtisan = fs.existsSync(path.join(dir, 'artisan'));
  const hasBootstrap = fs.existsSync(path.join(dir, 'bootstrap', 'app.php'));

  if (!hasLaravelDep && !hasArtisan && !hasBootstrap) {
    return { isLaravel: false, packageScope: null };
  }

  return {
    isLaravel: true,
    packageScope: composerJsonPath,
  };
}

interface ClassificationRule {
  patterns: string[];
  role: string;
  layer: ArchitectureLayer;
}

const CLASSIFICATION_RULES: ClassificationRule[] = [
  // Controllers
  { patterns: ['**/app/Http/Controllers/**/*.php'], role: 'controller', layer: 'presentation' },
  // Models / Entities (Eloquent)
  { patterns: ['**/app/Models/**/*.php'], role: 'entity', layer: 'domain' },
  // Services
  { patterns: ['**/app/Services/**/*.php'], role: 'service', layer: 'application' },
  // Repositories
  { patterns: ['**/app/Repositories/**/*.php'], role: 'repository', layer: 'infrastructure' },
  // Middleware
  { patterns: ['**/app/Http/Middleware/**/*.php'], role: 'middleware', layer: 'infrastructure' },
  // Service Providers / Bootstrap
  { patterns: ['**/app/Providers/**/*.php'], role: 'bootstrap', layer: 'application' },
  // Routes
  { patterns: ['**/routes/*.php'], role: 'api-route', layer: 'presentation' },
  // Requests / DTOs
  { patterns: ['**/app/Http/Requests/**/*.php'], role: 'dto', layer: 'presentation' },
  // Events / Listeners / Jobs
  { patterns: ['**/app/Events/**/*.php', '**/app/Listeners/**/*.php', '**/app/Jobs/**/*.php'], role: 'util', layer: 'application' },
];

export function classifyLaravelNode(
  node: GraphNode,
  _packageScopeDir: string,
): GraphNode {
  for (const rule of CLASSIFICATION_RULES) {
    const matched = micromatch.isMatch(node.id, rule.patterns, {
      dot: true,
    });
    if (matched) {
      node.frameworkRole = rule.role;
      node.layer = rule.layer;
      return node;
    }
  }

  node.frameworkRole = 'unclassified';
  node.layer = null;
  return node;
}

export function classifyLaravelNodes(
  nodes: GraphNode[],
  packageScopePath: string,
): GraphNode[] {
  const scopeDir = path.dirname(packageScopePath);
  const scopeRelative = scopeDir.replace(/\\/g, '/');

  return nodes.map((node) => {
    if (node.packageScope !== packageScopePath) return node;
    return classifyLaravelNode(node, scopeRelative);
  });
}
