import Parser from 'tree-sitter';
import Go from 'tree-sitter-go';
import * as fs from 'fs';
import * as path from 'path';
import type { CcMeasurementMode, SupportedLanguage } from '@analysoft/types';
import {
  type RawGoImport,
  processImportDeclaration,
  extractRegexGoImports,
} from './import-extractor';

export { RawGoImport };
export { resolveGoImport, readGoModulePath } from './go-resolver';

const goParser = new Parser();
goParser.setLanguage(Go);

const HIGH_CC_THRESHOLD = 15;
const GO_FUNCTION_NODES = new Set(['function_declaration', 'method_declaration', 'func_literal']);
const GO_BRANCH_NODES = new Set([
  'if_statement',
  'for_statement',
  'expression_case',
  'type_case',
  'communication_case',
]);

function incrementComplexity(type: string, node: Parser.SyntaxNode): number {
  if (GO_BRANCH_NODES.has(type)) return 1;
  if (type === 'binary_expression' && node.children.some((ch) => ch.type === '&&' || ch.type === '||')) {
    return 1;
  }
  return 0;
}

export interface ParsedGoFile {
  id: string;
  absolutePath: string;
  language: SupportedLanguage;
  loc: number;
  rawImports: RawGoImport[];
  cyclomaticComplexity: number;
  maxFunctionCC: number;
  avgFunctionCC: number;
  highComplexityFunctionsCount: number;
  functionCount: number;
  totalFileCC: number;
  ccMeasurementMode: CcMeasurementMode;
  packageName: string | null;
}

export function parseGoFile(absolutePath: string, projectRoot: string): ParsedGoFile | null {
  let source: string;
  let tree: Parser.Tree;
  try {
    source = fs.readFileSync(absolutePath, 'utf-8');
    const bufferSize = Math.max(32 * 1024, source.length * 2);
    tree = goParser.parse(source, undefined, { bufferSize });
  } catch {
    return null;
  }

  const rawImports: RawGoImport[] = [];
  const fnStack: number[] = [];
  const functionCCs: number[] = [];
  let topLevelCC = 1;
  let totalBranches = 0;
  let packageName: string | null = null;

  const traverse = (c: Parser.TreeCursor) => {
    const node = c.currentNode;
    const isFn = GO_FUNCTION_NODES.has(node.type);
    if (isFn) fnStack.push(1);

    if (node.type === 'package_clause') {
      const pkgIdent = node.namedChildren.find((ch) => ch.type === 'package_identifier');
      if (pkgIdent) packageName = pkgIdent.text;
    }

    const inc = incrementComplexity(node.type, node);
    if (inc > 0) {
      totalBranches += inc;
      if (fnStack.length > 0) fnStack[fnStack.length - 1] += inc;
      else topLevelCC += inc;
    }

    if (node.type === 'import_declaration') processImportDeclaration(node, rawImports);

    if (c.gotoFirstChild()) {
      traverse(c);
      while (c.gotoNextSibling()) traverse(c);
      c.gotoParent();
    }

    if (isFn) functionCCs.push(fnStack.pop()!);
  };

  traverse(tree.walk());
  extractRegexGoImports(source, rawImports);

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
    language: 'go',
    loc: source.split('\n').length,
    rawImports,
    cyclomaticComplexity: maxFunctionCC,
    maxFunctionCC,
    avgFunctionCC,
    highComplexityFunctionsCount,
    functionCount: functionCCs.length,
    totalFileCC,
    ccMeasurementMode: 'ast-function',
    packageName,
  };
}
