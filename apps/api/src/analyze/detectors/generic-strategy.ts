import micromatch from 'micromatch';
import type { ArchitectureLayer, GraphNode } from '@analysoft/types';

interface GenericRule {
  patterns: string[];
  role: string;
  layer: ArchitectureLayer;
}

const NON_WEB_RULES: GenericRule[] = [
  // CLI / Commands / Entrypoints
  {
    patterns: ['**/cli/**', 'cli/**', '**/commands/**', 'commands/**', '**/cmd/**', 'cmd/**', '**/bin/**', 'bin/**'],
    role: 'cli',
    layer: 'presentation',
  },
  // TUI / Terminal & Desktop UI
  {
    patterns: ['**/tui/**', 'tui/**', '**/widgets/**', '**/prompts/**', '**/views/**'],
    role: 'tui',
    layer: 'presentation',
  },
  // Hooks / Plugins / Extensions
  {
    patterns: ['**/plugins/**', 'plugins/**', '**/hooks/**', 'hooks/**', '**/extensions/**', '**/addons/**'],
    role: 'plugin',
    layer: 'application',
  },
  // Parsers & Analyzers
  {
    patterns: ['**/parser*/**', '**/*parser*.*', '**/ast/**', '**/lexer/**'],
    role: 'parser',
    layer: 'application',
  },
  {
    patterns: ['**/detector*/**', '**/*detector*.*', '**/analyzer*/**'],
    role: 'detector',
    layer: 'application',
  },
  // Scripts / Tooling / CI automation
  {
    patterns: ['**/scripts/lib/**', 'scripts/lib/**'],
    role: 'util',
    layer: 'application',
  },
  {
    patterns: ['**/scripts/**', 'scripts/**', '**/tools/**', 'tools/**', '**/tasks/**'],
    role: 'script',
    layer: 'application',
  },
  // Core / Domain / Models / Types
  {
    patterns: [
      '**/domain/**',
      'domain/**',
      '**/core/**',
      'core/**',
      '**/cores/**',
      'cores/**',
      '**/models/**',
      '**/types/**',
      '**/schema/**',
      'schema/**',
      '**/schemas/**',
    ],
    role: 'entity',
    layer: 'domain',
  },
  // Infrastructure: Adapters, I/O, Storage, Config
  {
    patterns: ['**/adapters/**', '**/clients/**', '**/providers/**', '**/drivers/**', '**/io/**', '**/network/**', '**/http/**'],
    role: 'adapter',
    layer: 'infrastructure',
  },
  {
    patterns: ['**/storage/**', '**/db/**', '**/cache/**'],
    role: 'repository',
    layer: 'infrastructure',
  },
  {
    patterns: ['**/config/**', 'config/**', '**/*config*.*', '**/settings/**'],
    role: 'config',
    layer: 'infrastructure',
  },
  // Application services / engines / pipelines
  {
    patterns: ['**/engine/**', '**/pipeline/**', '**/runner/**', '**/workflow/**', '**/services/**'],
    role: 'service',
    layer: 'application',
  },
  // Shared library / utilities
  {
    patterns: ['**/lib/**', 'lib/**', '**/utils/**', 'utils/**', '**/helpers/**', '**/shared/**', '**/common/**'],
    role: 'util',
    layer: 'application',
  },
  // Entrypoints
  {
    patterns: ['**/src/main.*', 'src/main.*', '**/src/index.*', 'src/index.*', '**/src/lib.rs', 'src/lib.rs', '**/__main__.py', '__main__.py'],
    role: 'bootstrap',
    layer: 'application',
  },
];

/**
 * Additive fallback classification for CLI, library, tooling, and multi-language repos.
 * Never overrides nodes already classified by a framework-specific detector.
 */
export function classifyNonWebNodes(nodes: GraphNode[]): void {
  for (const node of nodes) {
    if (node.frameworkRole !== null && node.frameworkRole !== 'unclassified') continue;
    if (node.layer !== null) continue;

    for (const rule of NON_WEB_RULES) {
      if (micromatch.isMatch(node.id, rule.patterns, { dot: true, nocase: true })) {
        node.frameworkRole = rule.role;
        node.layer = rule.layer;
        break;
      }
    }
  }
}

