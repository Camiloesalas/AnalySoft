import * as path from 'path';
import * as fs from 'fs';
import micromatch from 'micromatch';
import type { GraphNode, ArchitectureLayer } from '@analysoft/types';

export interface ReactNativeDetectionResult {
  isReactNative: boolean;
  isExpo: boolean;
  packageScope: string | null;
}

/**
 * Checks if a packageScope directory is a React Native or Expo project.
 */
export function detectReactNativeProject(
  packageJsonPath: string,
): ReactNativeDetectionResult {
  const dir = path.dirname(packageJsonPath);

  let pkg: Record<string, unknown> = {};
  try {
    pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
  } catch {
    return { isReactNative: false, isExpo: false, packageScope: null };
  }

  const deps = {
    ...(pkg.dependencies as Record<string, string> | undefined ?? {}),
    ...(pkg.devDependencies as Record<string, string> | undefined ?? {}),
  };

  const hasRN = 'react-native' in deps;
  const hasExpo = 'expo' in deps || fs.existsSync(path.join(dir, 'app.json'));
  const hasRNConfig =
    fs.existsSync(path.join(dir, 'metro.config.js')) ||
    fs.existsSync(path.join(dir, 'metro.config.cjs')) ||
    fs.existsSync(path.join(dir, 'react-native.config.js'));

  if (!hasRN && !hasExpo && !hasRNConfig) {
    return { isReactNative: false, isExpo: false, packageScope: null };
  }

  return {
    isReactNative: true,
    isExpo: hasExpo,
    packageScope: packageJsonPath,
  };
}

interface ClassificationRule {
  patterns: string[];
  role: string;
  layer: ArchitectureLayer;
}

const CLASSIFICATION_RULES: ClassificationRule[] = [
  // Expo Router / File-based navigation screens
  { patterns: ['**/app/**/*.{tsx,jsx,ts,js}'], role: 'screen', layer: 'presentation' },
  // Screens / Views
  { patterns: ['**/screens/**/*.{tsx,jsx}', '**/views/**/*.{tsx,jsx}'], role: 'screen', layer: 'presentation' },
  // Navigation / Routers
  { patterns: ['**/navigation/**/*.{ts,tsx,js,jsx}', '**/navigators/**/*.{ts,tsx,js,jsx}'], role: 'navigation', layer: 'application' },
  // Components
  { patterns: ['**/components/**/*.{tsx,jsx}', '**/components/**/*.{ts,js}'], role: 'component', layer: 'presentation' },
  // Hooks
  { patterns: ['**/hooks/**/*.{ts,tsx}'], role: 'hook', layer: 'presentation' },
  // State / Store / Context
  { patterns: ['**/store/**/*.{ts,tsx,js}', '**/context/**/*.{ts,tsx,js}', '**/reducers/**/*.{ts,js}'], role: 'state', layer: 'domain' },
  // Services / API / Utilities
  { patterns: ['**/services/**/*.{ts,tsx,js}', '**/api/**/*.{ts,tsx,js}'], role: 'service', layer: 'application' },
  { patterns: ['**/utils/**/*.{ts,tsx,js}', '**/helpers/**/*.{ts,tsx,js}'], role: 'util', layer: 'application' },
];

export function classifyReactNativeNode(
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

export function classifyReactNativeNodes(
  nodes: GraphNode[],
  packageScopePath: string,
): GraphNode[] {
  const scopeDir = path.dirname(packageScopePath);
  const scopeRelative = scopeDir.replace(/\\/g, '/');

  return nodes.map((node) => {
    if (node.packageScope !== packageScopePath) return node;
    return classifyReactNativeNode(node, scopeRelative);
  });
}
