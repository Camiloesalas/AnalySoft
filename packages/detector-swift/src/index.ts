import * as path from 'path';
import * as fs from 'fs';
import micromatch from 'micromatch';
import type { GraphNode, ArchitectureLayer } from '@analysoft/types';

export interface SwiftFrameworkDetectionResult {
  isSwiftUI: boolean;
  isUIKit: boolean;
  packageScope: string | null;
}

/**
 * Checks if a project directory is an iOS / Swift project (Package.swift, *.xcodeproj, Podfile).
 */
export function detectSwiftProject(swiftManifestPath: string): SwiftFrameworkDetectionResult {
  const dir = path.dirname(swiftManifestPath);

  let content = '';
  try {
    content = fs.readFileSync(swiftManifestPath, 'utf-8').toLowerCase();
  } catch {
    // Manifest unreadable; fall back to directory heuristics
  }

  const isSwiftUI = content.includes('swiftui') || fs.existsSync(path.join(dir, 'Package.swift'));
  const isUIKit = content.includes('uikit');

  return {
    isSwiftUI: isSwiftUI || (!isUIKit),
    isUIKit,
    packageScope: swiftManifestPath,
  };
}

interface ClassificationRule {
  patterns: string[];
  role: string;
  layer: ArchitectureLayer;
}

const CLASSIFICATION_RULES: ClassificationRule[] = [
  // Views (SwiftUI / UIKit)
  { patterns: ['**/Views/**/*.swift', '**/*View.swift', '**/*ViewController.swift', '**/Screens/**/*.swift', '**/UI/**/*.swift'], role: 'controller', layer: 'presentation' },
  // Models / Entities
  { patterns: ['**/Models/**/*.swift', '**/*Entity.swift', '**/Domain/**/*.swift', '**/Entities/**/*.swift'], role: 'entity', layer: 'domain' },
  // ViewModels / UseCases / Services
  { patterns: ['**/ViewModels/**/*.swift', '**/*ViewModel.swift', '**/UseCases/**/*.swift', '**/*UseCase.swift', '**/Services/**/*.swift', '**/*Service.swift'], role: 'service', layer: 'application' },
  // Repositories / Storage / Networking / CoreData
  { patterns: ['**/Repositories/**/*.swift', '**/*Repository.swift', '**/Networking/**/*.swift', '**/*NetworkManager.swift', '**/Storage/**/*.swift', '**/CoreData/**/*.swift', '**/Database/**/*.swift'], role: 'repository', layer: 'infrastructure' },
  // DTOs
  { patterns: ['**/DTOs/**/*.swift', '**/*DTO.swift', '**/Dtos/**/*.swift'], role: 'dto', layer: 'presentation' },
  // Bootstrap / App / SceneDelegate
  { patterns: ['**/*App.swift', '**/AppDelegate.swift', '**/SceneDelegate.swift'], role: 'bootstrap', layer: 'application' },
];

/**
 * Classifies a single Swift node based on iOS native architectural conventions.
 */
export function classifySwiftNode(node: GraphNode): GraphNode {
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
 * Classifies all Swift nodes belonging to a packageScope.
 */
export function classifySwiftNodes(
  nodes: GraphNode[],
  packageScopePath: string,
): GraphNode[] {
  return nodes.map((node) => {
    if (node.packageScope !== packageScopePath) return node;
    return classifySwiftNode(node);
  });
}
