export * from './walker';
export * from './gitignore';
export * from './project-files-scanner';
export * from './parser';
export * from './resolver';
export * from './multi-lang-parser';

import {
  walkProject,
  walkTestFiles,
  findPackageScopes,
  resolvePackageScope,
  isTestFilePath,
  ParserOptions,
} from './walker';
import { loadGitignoreMatcher } from './gitignore';
import { scanProjectFiles } from './project-files-scanner';
import { ParsedFile } from './parser';
import { extractFastTestImports } from './fast-test-imports';
import { normalizeAbsPathKey, parseFileByExtension, resolveTargetNode } from './multi-lang-parser';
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
    ...(pf.testLoc && pf.testLoc > 0 ? { testLoc: pf.testLoc } : {}),
    exports: pf.exports,
    metrics: {
      fanIn: 0,
      fanOut: 0,
      productionDependents: 0,
      testDependents: 0,
      cyclomaticComplexity: pf.cyclomaticComplexity,
      ...(pf.maxFunctionCC !== undefined ? { maxFunctionCC: pf.maxFunctionCC } : {}),
      ...(pf.avgFunctionCC !== undefined ? { avgFunctionCC: pf.avgFunctionCC } : {}),
      ...(pf.highComplexityFunctionsCount !== undefined
        ? { highComplexityFunctionsCount: pf.highComplexityFunctionsCount }
        : {}),
      ...(pf.functionCount !== undefined ? { functionCount: pf.functionCount } : {}),
      ...(pf.totalFileCC !== undefined ? { totalFileCC: pf.totalFileCC } : {}),
      ...(pf.ccMeasurementMode !== undefined ? { ccMeasurementMode: pf.ccMeasurementMode } : {}),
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
    nodeIndexByAbsPath.set(normalizeAbsPathKey(parsedFiles[i].absolutePath), nodes[i]);
    nodeIndexById.set(nodes[i].id, nodes[i]);
    fileIdsSet.add(nodes[i].id);
  }

  const edges: GraphEdge[] = [];
  const edgeByPair = new Map<string, GraphEdge>();

  for (let i = 0; i < parsedFiles.length; i++) {
    const pf = parsedFiles[i];
    const sourceNode = nodes[i];
    const sourceIsTest = isTestFilePath(sourceNode.id);

    for (const rawImport of pf.rawImports) {
      const targetNode = resolveTargetNode(
        rawImport,
        pf,
        options.projectRoot,
        nodeIndexByAbsPath,
        fileIdsSet,
        nodeIndexById,
      );

      if (!targetNode || targetNode.id === sourceNode.id) continue;

      const pairKey = `${sourceNode.id}->${targetNode.id}`;
      const incomingType: GraphEdge['type'] =
        rawImport.edgeType ?? (rawImport.isDynamic ? 'dynamic-import' : 'import');
      const existing = edgeByPair.get(pairKey);
      if (existing) {
        // Runtime imports always take precedence over compile-time type-only imports
        if (existing.type === 'type-import' && incomingType !== 'type-import') {
          existing.type = incomingType;
        }
        for (const sym of rawImport.importedSymbols) {
          if (!existing.importedSymbols.includes(sym)) existing.importedSymbols.push(sym);
        }
        continue;
      }

      const edge: GraphEdge = {
        source: sourceNode.id,
        target: targetNode.id,
        type: incomingType,
        importedSymbols: [...rawImport.importedSymbols],
        isCircular: false,
      };
      edgeByPair.set(pairKey, edge);
      edges.push(edge);

      sourceNode.metrics.fanOut++;
      if (sourceIsTest) {
        targetNode.metrics.testDependents = (targetNode.metrics.testDependents ?? 0) + 1;
      } else {
        targetNode.metrics.productionDependents = (targetNode.metrics.productionDependents ?? 0) + 1;
        targetNode.metrics.fanIn = targetNode.metrics.productionDependents;
      }
    }
  }

  // Track testDependents from excluded test files without running full AST/CC on tests
  if (options.extendDefaults !== false) {
    const testFiles = await walkTestFiles({ ...options, respectGitignore, gitignoreMatcher });
    for (const testFilePath of testFiles) {
      const testParsed = extractFastTestImports(testFilePath, options.projectRoot);
      if (!testParsed) continue;
      const seenTargets = new Set<string>();
      for (const rawImport of testParsed.rawImports) {
        const targetNode = resolveTargetNode(
          rawImport,
          testParsed,
          options.projectRoot,
          nodeIndexByAbsPath,
          fileIdsSet,
          nodeIndexById,
        );
        if (!targetNode || targetNode.id === testParsed.id || seenTargets.has(targetNode.id)) continue;
        seenTargets.add(targetNode.id);
        targetNode.metrics.testDependents = (targetNode.metrics.testDependents ?? 0) + 1;
      }
    }
  }

  return { nodes, edges, parseErrors, packageJsonPaths, projectFiles };
}
