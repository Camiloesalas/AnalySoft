import Parser from 'tree-sitter';
import PHP from 'tree-sitter-php';
import * as fs from 'fs';
import * as path from 'path';
import type { CcMeasurementMode } from '@analysoft/types';

const phpParser = new Parser();
phpParser.setLanguage(PHP.php);

const HIGH_CC_THRESHOLD = 15;
const PHP_FUNCTION_NODES = new Set([
  'function_definition',
  'method_declaration',
  'anonymous_function_creation_expression',
  'arrow_function',
]);
const PHP_BRANCH_NODES = new Set([
  'if_statement',
  'else_if_clause',
  'for_statement',
  'foreach_statement',
  'while_statement',
  'do_statement',
  'catch_clause',
  'conditional_expression',
  'case_statement',
]);

export interface RawPhpImport {
  specifier: string;
  importedSymbols: string[];
}

export interface ParsedPhpFile {
  id: string;
  absolutePath: string;
  loc: number;
  rawImports: RawPhpImport[];
  cyclomaticComplexity: number;
  maxFunctionCC: number;
  avgFunctionCC: number;
  highComplexityFunctionsCount: number;
  functionCount: number;
  totalFileCC: number;
  ccMeasurementMode: CcMeasurementMode;
}

export function parsePhpFile(absolutePath: string, projectRoot: string): ParsedPhpFile | null {
  let source: string;
  try {
    source = fs.readFileSync(absolutePath, 'utf-8');
  } catch {
    return null;
  }

  let tree: Parser.Tree;
  try {
    const bufferSize = Math.max(32 * 1024, source.length * 2);
    tree = phpParser.parse(source, undefined, { bufferSize });
  } catch {
    return null;
  }

  const rawImports: RawPhpImport[] = [];
  const fnStack: number[] = [];
  const functionCCs: number[] = [];
  let topLevelCC = 1;
  let totalBranches = 0;

  const traverse = (c: Parser.TreeCursor) => {
    const node = c.currentNode;
    const type = node.type;
    const isFn = PHP_FUNCTION_NODES.has(type);
    if (isFn) fnStack.push(1);

    if (PHP_BRANCH_NODES.has(type)) {
      totalBranches++;
      if (fnStack.length > 0) fnStack[fnStack.length - 1]++;
      else topLevelCC++;
    }

    if (type === 'namespace_use_declaration' || type === 'use_declaration') {
      const matches = node.text.match(/use\s+([^;]+);/g);
      if (matches) {
        for (const m of matches) {
          const specifier = m.replace(/^use\s+/, '').replace(/;$/, '').trim();
          rawImports.push({ specifier, importedSymbols: [] });
        }
      }
    }

    if (
      type === 'include_expression' ||
      type === 'require_expression' ||
      type === 'include_once_expression' ||
      type === 'require_once_expression'
    ) {
      const match = node.text.match(/(?:require|include)(?:_once)?\s*\(?['"]([^'"]+)['"]\)?/);
      if (match) {
        rawImports.push({ specifier: match[1], importedSymbols: [] });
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

  const totalFileCC = 1 + totalBranches;
  const maxFunctionCC = functionCCs.length > 0
    ? Math.max(topLevelCC > 1 ? topLevelCC : 1, ...functionCCs)
    : Math.max(1, topLevelCC);
  const avgFunctionCC = functionCCs.length > 0
    ? Math.round((functionCCs.reduce((a, b) => a + b, 0) / functionCCs.length) * 10) / 10
    : maxFunctionCC;
  const highComplexityFunctionsCount = functionCCs.length > 0
    ? functionCCs.filter((cc) => cc > HIGH_CC_THRESHOLD).length + (topLevelCC > HIGH_CC_THRESHOLD ? 1 : 0)
    : (maxFunctionCC > HIGH_CC_THRESHOLD ? 1 : 0);

  return {
    id: path.relative(projectRoot, absolutePath).replace(/\\/g, '/'),
    absolutePath,
    loc: source.split('\n').length,
    rawImports,
    cyclomaticComplexity: maxFunctionCC,
    maxFunctionCC,
    avgFunctionCC,
    highComplexityFunctionsCount,
    functionCount: functionCCs.length,
    totalFileCC,
    ccMeasurementMode: 'ast-function',
  };
}

export function resolvePhpNamespace(specifier: string, _projectRoot: string, fileIds: Set<string>): string | null {
  let normalized = specifier.replace(/\\/g, '/');

  if (normalized.startsWith('App/')) {
    normalized = 'app/' + normalized.slice(4);
  }

  const candidate = normalized.endsWith('.php') ? normalized : `${normalized}.php`;
  if (fileIds.has(candidate)) return candidate;

  const candidateLower = candidate.toLowerCase();
  for (const id of fileIds) {
    if (id.toLowerCase() === candidateLower) return id;
  }

  return null;
}
