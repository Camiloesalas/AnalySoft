import Parser from 'tree-sitter';
import Python from 'tree-sitter-python';
import * as fs from 'fs';
import * as path from 'path';
import type { CcMeasurementMode, SupportedLanguage } from '@analysoft/types';

const pythonParser = new Parser();
pythonParser.setLanguage(Python);

const HIGH_CC_THRESHOLD = 15;
const PY_FUNCTION_NODES = new Set(['function_definition']);
const PY_BRANCH_NODES = new Set([
  'if_statement',
  'elif_clause',
  'for_statement',
  'while_statement',
  'except_clause',
  'conditional_expression',
  'boolean_operator',
]);

export interface RawPythonImport {
  specifier: string;
  importedSymbols: string[];
}

export interface ParsedPythonFile {
  id: string;
  absolutePath: string;
  language: SupportedLanguage;
  loc: number;
  rawImports: RawPythonImport[];
  cyclomaticComplexity: number;
  maxFunctionCC: number;
  avgFunctionCC: number;
  highComplexityFunctionsCount: number;
  functionCount: number;
  totalFileCC: number;
  ccMeasurementMode: CcMeasurementMode;
}

function summarizeFnCC(functionCCs: readonly number[], topLevelCC: number, totalBranches: number) {
  const totalFileCC = 1 + totalBranches;
  if (functionCCs.length === 0) {
    const maxCC = Math.max(1, topLevelCC);
    return {
      maxFunctionCC: maxCC,
      avgFunctionCC: maxCC,
      highComplexityFunctionsCount: maxCC > HIGH_CC_THRESHOLD ? 1 : 0,
      functionCount: 0,
      totalFileCC,
    };
  }
  let maxFn = topLevelCC > 1 ? topLevelCC : 1;
  let sum = 0;
  let highCount = topLevelCC > HIGH_CC_THRESHOLD ? 1 : 0;
  for (const cc of functionCCs) {
    if (cc > maxFn) maxFn = cc;
    sum += cc;
    if (cc > HIGH_CC_THRESHOLD) highCount++;
  }
  return {
    maxFunctionCC: maxFn,
    avgFunctionCC: Math.round((sum / functionCCs.length) * 10) / 10,
    highComplexityFunctionsCount: highCount,
    functionCount: functionCCs.length,
    totalFileCC,
  };
}

export function parsePythonFile(absolutePath: string, projectRoot: string): ParsedPythonFile | null {
  let source: string;
  try {
    source = fs.readFileSync(absolutePath, 'utf-8');
  } catch {
    return null;
  }

  let tree: Parser.Tree;
  try {
    const bufferSize = Math.max(32 * 1024, source.length * 2);
    tree = pythonParser.parse(source, undefined, { bufferSize });
  } catch {
    return null;
  }

  const rawImports: RawPythonImport[] = [];
  const fnStack: number[] = [];
  const functionCCs: number[] = [];
  let topLevelCC = 1;
  let totalBranches = 0;

  const traverse = (c: Parser.TreeCursor) => {
    const node = c.currentNode;
    const type = node.type;
    const isFn = PY_FUNCTION_NODES.has(type);
    if (isFn) fnStack.push(1);

    if (PY_BRANCH_NODES.has(type)) {
      totalBranches++;
      if (fnStack.length > 0) fnStack[fnStack.length - 1]++;
      else topLevelCC++;
    }

    if (type === 'import_statement') {
      const matches = node.text.match(/import\s+([a-zA-Z0-9_.,\s]+)/);
      if (matches) {
        const modules = matches[1].split(',').map((m) => m.trim().split(/\s+as\s+/)[0]);
        for (const mod of modules) {
          if (mod) rawImports.push({ specifier: mod, importedSymbols: [] });
        }
      }
    }

    if (type === 'import_from_statement') {
      const match = node.text.match(/from\s+(\.+[a-zA-Z0-9_.]*|[a-zA-Z0-9_.]+)\s+import/);
      if (match) {
        rawImports.push({ specifier: match[1].trim(), importedSymbols: [] });
      }
    }

    if (c.gotoFirstChild()) {
      traverse(c);
      while (c.gotoNextSibling()) traverse(c);
      c.gotoParent();
    }

    if (isFn) functionCCs.push(fnStack.pop()!);
  };

  traverse(tree.walk());

  const fromImportLines = source.match(/^(?:from\s+(\.+[a-zA-Z0-9_.]*|[a-zA-Z0-9_.]+)\s+import|import\s+([a-zA-Z0-9_.]+))/gm);
  if (fromImportLines) {
    for (const line of fromImportLines) {
      const fromMatch = line.match(/^from\s+(\.+[a-zA-Z0-9_.]*|[a-zA-Z0-9_.]+)\s+import/);
      const impMatch = line.match(/^import\s+([a-zA-Z0-9_.]+)/);
      const spec = fromMatch ? fromMatch[1] : impMatch ? impMatch[1] : null;
      if (spec && !rawImports.some((i) => i.specifier === spec)) {
        rawImports.push({ specifier: spec, importedSymbols: [] });
      }
    }
  }

  const summary = summarizeFnCC(functionCCs, topLevelCC, totalBranches);

  return {
    id: path.relative(projectRoot, absolutePath).replace(/\\/g, '/'),
    absolutePath,
    language: 'py',
    loc: source.split('\n').length,
    rawImports,
    cyclomaticComplexity: summary.maxFunctionCC,
    ...summary,
    ccMeasurementMode: 'ast-function',
  };
}

function matchPathAnchored(fileIds: Set<string>, candidates: string[]): string | null {
  for (const cand of candidates) {
    if (fileIds.has(cand)) return cand;
  }
  for (const cand of candidates) {
    const candLower = cand.toLowerCase();
    const suffixed = `/${candLower}`;
    for (const id of fileIds) {
      const lower = id.toLowerCase();
      if (lower === candLower || lower.endsWith(suffixed)) return id;
    }
  }
  return null;
}

export function resolvePythonImport(
  specifier: string,
  fileIds: Set<string>,
  sourceRelativeId?: string,
): string | null {
  const trimmed = specifier.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('.') && sourceRelativeId) {
    const leadingDots = trimmed.match(/^\.+/)?.[0].length ?? 1;
    const rest = trimmed.slice(leadingDots).replace(/\./g, '/');
    let baseDir = path.posix.dirname(sourceRelativeId.replace(/\\/g, '/'));
    if (baseDir === '.') baseDir = '';
    for (let i = 1; i < leadingDots; i++) {
      baseDir = baseDir.includes('/') ? baseDir.slice(0, baseDir.lastIndexOf('/')) : '';
    }
    const targetBase = [baseDir, rest].filter(Boolean).join('/');
    if (!targetBase) return null;
    const relCandidates = [`${targetBase}.py`, `${targetBase}/__init__.py`];
    for (const cand of relCandidates) {
      if (fileIds.has(cand)) return cand;
    }
    return null;
  }

  const pathLike = trimmed.replace(/^\.+/, '').replace(/\./g, '/');
  if (!pathLike) return null;

  return matchPathAnchored(fileIds, [`${pathLike}.py`, `${pathLike}/__init__.py`]);
}
