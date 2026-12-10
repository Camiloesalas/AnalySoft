import * as path from 'path';
import * as fs from 'fs';
import micromatch from 'micromatch';
import type { GraphNode, ArchitectureLayer, NextjsFrameworkRole } from '@analysoft/types';

export type RouterType = 'app' | 'pages' | 'both' | 'unknown';

export interface NextjsDetectionResult {
  isNextjs: boolean;
  routerType: RouterType;
  packageScope: string | null;
}

/**
 * Checks if a packageScope directory is a Next.js project.
 */
export function detectNextjsProject(
  packageJsonPath: string,
): NextjsDetectionResult {
  const dir = path.dirname(packageJsonPath);

  let pkg: Record<string, unknown> = {};
  try {
    pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
  } catch {
    return { isNextjs: false, routerType: 'unknown', packageScope: null };
  }

  const deps = {
    ...(pkg.dependencies as Record<string, string> | undefined ?? {}),
    ...(pkg.devDependencies as Record<string, string> | undefined ?? {}),
  };

  const hasNextDep = 'next' in deps;
  const hasNextConfig =
    fs.existsSync(path.join(dir, 'next.config.js')) ||
    fs.existsSync(path.join(dir, 'next.config.mjs')) ||
    fs.existsSync(path.join(dir, 'next.config.ts'));
  const hasAppDir = fs.existsSync(path.join(dir, 'app'));
  const hasPagesDir = fs.existsSync(path.join(dir, 'pages'));

  if (!hasNextDep && !hasNextConfig) {
    return { isNextjs: false, routerType: 'unknown', packageScope: null };
  }

  const hasAppLayout = fs.existsSync(path.join(dir, 'app', 'layout.tsx'))
    || fs.existsSync(path.join(dir, 'app', 'layout.jsx'))
    || fs.existsSync(path.join(dir, 'src', 'app', 'layout.tsx'));
  const hasPagesApp = fs.existsSync(path.join(dir, 'pages', '_app.tsx'))
    || fs.existsSync(path.join(dir, 'pages', '_app.jsx'))
    || fs.existsSync(path.join(dir, 'src', 'pages', '_app.tsx'));

  let routerType: RouterType = 'unknown';
  if (hasAppLayout && hasPagesApp) routerType = 'both';
  else if (hasAppLayout) routerType = 'app';
  else if (hasPagesApp) routerType = 'pages';
  else if (hasAppDir) routerType = 'app';
  else if (hasPagesDir) routerType = 'pages';

  return { isNextjs: true, routerType, packageScope: packageJsonPath };
}

interface ClassificationRule {
  patterns: string[];
  role: NextjsFrameworkRole;
  layer: ArchitectureLayer;
}

const CLASSIFICATION_RULES: ClassificationRule[] = [
  // App Router
  { patterns: ['**/app/**/page.{tsx,jsx,ts,js}'], role: 'page', layer: 'presentation' },
  { patterns: ['**/app/**/layout.{tsx,jsx,ts,js}'], role: 'layout', layer: 'presentation' },
  { patterns: ['**/app/**/route.{ts,js}'], role: 'api-route', layer: 'application' },
  { patterns: ['**/app/**/loading.{tsx,jsx}', '**/app/**/error.{tsx,jsx}', '**/app/**/not-found.{tsx,jsx}'], role: 'boundary', layer: 'presentation' },
  // Middleware
  { patterns: ['**/middleware.{ts,js}'], role: 'middleware', layer: 'application' },
  // Pages Router
  { patterns: ['**/pages/api/**/*.{ts,js}'], role: 'api-route', layer: 'application' },
  { patterns: ['**/pages/**/*.{tsx,jsx}'], role: 'page', layer: 'presentation' },
  // Shared conventions
  { patterns: ['**/components/**/*.{tsx,jsx}', '**/components/**/*.{ts,js}'], role: 'component', layer: 'presentation' },
  { patterns: ['**/hooks/**/*.{ts,tsx}'], role: 'hook', layer: 'presentation' },
  { patterns: ['**/lib/**/*.{ts,tsx,js}', '**/utils/**/*.{ts,tsx,js}'], role: 'util', layer: 'application' },
  { patterns: ['**/services/**/*.{ts,tsx,js}'], role: 'service', layer: 'application' },
];

/**
 * Classifies a single node's frameworkRole and layer based on Next.js conventions.
 * Returns the node mutated in place.
 */
export function classifyNextjsNode(
  node: GraphNode,
  packageScopeDir: string,
): GraphNode {
  // Compute relative path from the packageScope dir
  const relativePath = node.id.startsWith(
    path.relative(process.cwd(), packageScopeDir).replace(/\\/g, '/') + '/',
  )
    ? node.id
    : node.id;

  for (const rule of CLASSIFICATION_RULES) {
    const matched = micromatch.isMatch(relativePath, rule.patterns, {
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

/**
 * Classifies all nodes that belong to a Next.js packageScope.
 * Mutates nodes in place and returns them.
 */
export function classifyNextjsNodes(
  nodes: GraphNode[],
  packageScopePath: string,
): GraphNode[] {
  const scopeDir = path.dirname(packageScopePath);
  const scopeRelative = scopeDir.replace(/\\/g, '/');

  return nodes.map((node) => {
    // Only classify nodes within this package scope
    if (node.packageScope !== packageScopePath) return node;
    return classifyNextjsNode(node, scopeRelative);
  });
}
