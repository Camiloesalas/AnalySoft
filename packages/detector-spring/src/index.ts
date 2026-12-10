import * as path from 'path';
import * as fs from 'fs';
import micromatch from 'micromatch';
import type { GraphNode, ArchitectureLayer } from '@analysoft/types';

export interface SpringDetectionResult {
  isSpring: boolean;
  isAndroid: boolean;
  packageScope: string | null;
}

/**
 * Checks if a directory is a Spring Boot or Android project.
 */
export function detectSpringProject(
  buildFilePath: string,
): SpringDetectionResult {
  const dir = path.dirname(buildFilePath);

  let content = '';
  try {
    content = fs.readFileSync(buildFilePath, 'utf-8');
  } catch {
    return { isSpring: false, isAndroid: false, packageScope: null };
  }

  const isSpring =
    content.includes('org.springframework') ||
    content.includes('spring-boot') ||
    fs.existsSync(path.join(dir, 'src', 'main', 'resources', 'application.properties')) ||
    fs.existsSync(path.join(dir, 'src', 'main', 'resources', 'application.yml'));

  const isAndroid =
    content.includes('com.android.application') ||
    content.includes('com.android.library') ||
    fs.existsSync(path.join(dir, 'src', 'main', 'AndroidManifest.xml'));

  if (!isSpring && !isAndroid) {
    return { isSpring: false, isAndroid: false, packageScope: null };
  }

  return {
    isSpring,
    isAndroid,
    packageScope: buildFilePath,
  };
}

interface ClassificationRule {
  patterns: string[];
  role: string;
  layer: ArchitectureLayer;
}

const CLASSIFICATION_RULES: ClassificationRule[] = [
  // Controllers
  { patterns: ['**/*Controller.{java,kt}'], role: 'controller', layer: 'presentation' },
  // Services
  { patterns: ['**/*Service.{java,kt}', '**/*ServiceImpl.{java,kt}'], role: 'service', layer: 'application' },
  // Repositories & Data Access
  { patterns: ['**/*Repository.{java,kt}', '**/*Dao.{java,kt}'], role: 'repository', layer: 'infrastructure' },
  // Entities / Models
  { patterns: ['**/*Entity.{java,kt}', '**/*Model.{java,kt}', '**/model/**/*.{java,kt}', '**/entity/**/*.{java,kt}'], role: 'entity', layer: 'domain' },
  // DTOs
  { patterns: ['**/*Dto.{java,kt}', '**/*DTO.{java,kt}', '**/dto/**/*.{java,kt}'], role: 'dto', layer: 'presentation' },
  // Configuration / Entry Point
  { patterns: ['**/*Application.{java,kt}', '**/*Config.{java,kt}', '**/config/**/*.{java,kt}'], role: 'bootstrap', layer: 'application' },
  // Security / Guards
  { patterns: ['**/*Security.{java,kt}', '**/*Filter.{java,kt}', '**/security/**/*.{java,kt}'], role: 'guard', layer: 'infrastructure' },
  // Android Activities / Fragments / ViewModels / Screens
  { patterns: ['**/*Activity.{java,kt}', '**/*Fragment.{java,kt}', '**/*Screen.{java,kt}'], role: 'screen', layer: 'presentation' },
  { patterns: ['**/*ViewModel.{java,kt}'], role: 'state', layer: 'domain' },
];

/**
 * Classifies a single node's frameworkRole and layer based on Spring / Java / Kotlin conventions.
 */
export function classifySpringNode(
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

/**
 * Classifies all nodes that belong to a Spring / Android packageScope.
 */
export function classifySpringNodes(
  nodes: GraphNode[],
  packageScopePath: string,
): GraphNode[] {
  const scopeDir = path.dirname(packageScopePath);
  const scopeRelative = scopeDir.replace(/\\/g, '/');

  return nodes.map((node) => {
    if (node.packageScope !== packageScopePath) return node;
    return classifySpringNode(node, scopeRelative);
  });
}
