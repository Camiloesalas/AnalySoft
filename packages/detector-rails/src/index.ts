import * as path from 'path';
import * as fs from 'fs';
import micromatch from 'micromatch';
import type { GraphNode, ArchitectureLayer } from '@analysoft/types';

export interface RailsFrameworkDetectionResult {
  isRails: boolean;
  packageScope: string | null;
}

/**
 * Checks if a project directory is a Ruby on Rails project (Gemfile with rails, config/routes.rb, bin/rails).
 */
export function detectRailsProject(gemfileOrRoutesPath: string): RailsFrameworkDetectionResult {
  const dir = path.dirname(gemfileOrRoutesPath);

  let content = '';
  try {
    content = fs.readFileSync(gemfileOrRoutesPath, 'utf-8').toLowerCase();
  } catch {
    // Manifest unreadable; fall back to directory heuristics
  }

  const isRails =
    content.includes("gem 'rails'") ||
    content.includes('gem "rails"') ||
    fs.existsSync(path.join(dir, 'config', 'routes.rb')) ||
    fs.existsSync(path.join(dir, 'bin', 'rails')) ||
    fs.existsSync(path.join(dir, 'Rakefile'));

  return {
    isRails,
    packageScope: gemfileOrRoutesPath,
  };
}

interface ClassificationRule {
  patterns: string[];
  role: string;
  layer: ArchitectureLayer;
}

const CLASSIFICATION_RULES: ClassificationRule[] = [
  // Controllers
  { patterns: ['**/app/controllers/**/*.rb', '**/controllers/**/*.rb'], role: 'controller', layer: 'presentation' },
  // Models (ActiveRecord)
  { patterns: ['**/app/models/**/*.rb', '**/models/**/*.rb'], role: 'entity', layer: 'domain' },
  // Services / Use cases
  { patterns: ['**/app/services/**/*.rb', '**/services/**/*.rb', '**/app/use_cases/**/*.rb'], role: 'service', layer: 'application' },
  // Jobs / Mailers
  { patterns: ['**/app/jobs/**/*.rb', '**/app/mailers/**/*.rb'], role: 'util', layer: 'application' },
  // Helpers / Serializers
  { patterns: ['**/app/helpers/**/*.rb', '**/app/serializers/**/*.rb'], role: 'dto', layer: 'presentation' },
  // Config / Routes / Bootstrap
  { patterns: ['**/config/routes.rb', '**/config/application.rb', '**/config/environment.rb', '**/config/environments/*.rb'], role: 'bootstrap', layer: 'application' },
  // Migrations / Database
  { patterns: ['**/db/migrate/*.rb', '**/db/schema.rb', '**/db/seeds.rb'], role: 'repository', layer: 'infrastructure' },
];

export function classifyRailsNode(node: GraphNode): GraphNode {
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

export function classifyRailsNodes(
  nodes: GraphNode[],
  packageScopePath: string,
): GraphNode[] {
  return nodes.map((node) => {
    if (node.packageScope !== packageScopePath) return node;
    return classifyRailsNode(node);
  });
}
