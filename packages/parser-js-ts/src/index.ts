export * from './walker';
export * from './gitignore';
export * from './project-files-scanner';
export * from './parser';
export * from './resolver';
export * from './multi-lang-parser';

import { walkProject, findPackageScopes, resolvePackageScope, ParserOptions } from './walker';
import { loadGitignoreMatcher } from './gitignore';
import { scanProjectFiles } from './project-files-scanner';
import { ParsedFile } from './parser';
import { parseFileByExtension, resolveTargetNode } from './multi-lang-parser';
import type { GraphNode, GraphEdge, ParseError, ProjectFileEntry } from '@analysoft/types';

export interface ParseProjectResult {
  nodes: GraphNode[];
  edges: GraphEdge[];
  parseErrors: ParseError[];
  packageJsonPaths: string[];
  projectFiles: ProjectFileEntry[];
}

export async function parseProject(options: ParserOptions): Promise<ParseProjectResult> {
  const respectGitignore = options.respectGitignore ?? true;
  const gitignoreMatcher = respectGitignore
    ? (options.gitignoreMatcher ?? loadGitignoreMatcher(options.projectRoot))
    : () => false;

  const files = await walkProject({ ...options, respectGitignore, gitignoreMatcher });
  const packageJsonPaths = await findPackageScopes(options.projectRoot, gitignoreMatcher);
  const projectFiles = scanProjectFiles(options.projectRoot, {
    respectGitignore,
    gitignoreMatcher,
  });

  const parsedFiles: ParsedFile[] = [];
  const parseErrors: ParseError[] = [];

  for (const filePath of files) {
    const parsed = parseFileByExtension(filePath, options.projectRoot);
    if (parsed) {
      parsedFiles.push(parsed);
    } else {
      parseErrors.push({ file: filePath, reason: 'Failed to parse file' });
    }
  }

  const nodes: GraphNode[] = parsedFiles.map((pf) => ({
    id: pf.id,
    language: pf.language,
    frameworkRole: null,
    loc: pf.loc,
    exports: pf.exports,
    metrics: {
      fanIn: 0,
      fanOut: 0,
      cyclomaticComplexity: pf.cyclomaticComplexity,
      cycleLength: 1,
    },
    healthScore: 100,
    layer: null,
    packageScope: resolvePackageScope(pf.absolutePath.replace(/\\/g, '/'), packageJsonPaths),
  }));

  const nodeIndexByAbsPath = new Map<string, GraphNode>();
  const nodeIndexById = new Map<string, GraphNode>();
  const fileIdsSet = new Set<string>();

  for (let i = 0; i < parsedFiles.length; i++) {
    const absNormalized = parsedFiles[i].absolutePath.replace(/\\/g, '/');
    nodeIndexByAbsPath.set(absNormalized, nodes[i]);
    nodeIndexById.set(nodes[i].id, nodes[i]);
    fileIdsSet.add(nodes[i].id);
  }

  const edges: GraphEdge[] = [];
  const edgeByPair = new Map<string, GraphEdge>();

  for (let i = 0; i < parsedFiles.length; i++) {
    const pf = parsedFiles[i];
    const sourceNode = nodes[i];

    for (const rawImport of pf.rawImports) {
      const targetNode = resolveTargetNode(
        rawImport,
        pf,
        options.projectRoot,
        nodeIndexByAbsPath,
        fileIdsSet,
        nodeIndexById,
      );

      if (!targetNode) continue;
      const pairKey = `${sourceNode.id}->${targetNode.id}`;
      const existing = edgeByPair.get(pairKey);
      if (existing) {
        for (const sym of rawImport.importedSymbols) {
          if (!existing.importedSymbols.includes(sym)) existing.importedSymbols.push(sym);
        }
        continue;
      }

      const edge: GraphEdge = {
        source: sourceNode.id,
        target: targetNode.id,
        type: rawImport.edgeType ?? (rawImport.isDynamic ? 'dynamic-import' : 'import'),
        importedSymbols: [...rawImport.importedSymbols],
        isCircular: false,
      };
      edgeByPair.set(pairKey, edge);
      edges.push(edge);
      targetNode.metrics.fanIn++;
      sourceNode.metrics.fanOut++;
    }
  }

  return { nodes, edges, parseErrors, packageJsonPaths, projectFiles };
}
