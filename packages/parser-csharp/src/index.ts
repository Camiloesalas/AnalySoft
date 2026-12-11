import Parser from 'tree-sitter';
import CSharp from 'tree-sitter-c-sharp';
import * as fs from 'fs';
import * as path from 'path';
import type { CcMeasurementMode, SupportedLanguage } from '@analysoft/types';
import { type RawCSharpImport, extractRegexCSharp } from './csharp-regex';

export { RawCSharpImport };

const csharpParser = new Parser();
csharpParser.setLanguage(CSharp);

const HIGH_CC_THRESHOLD = 15;
const CS_FUNCTION_NODES = new Set([
  'method_declaration',
  'constructor_declaration',
  'local_function_statement',
  'lambda_expression',
  'anonymous_method_expression',
]);
const CS_BRANCH_NODES = new Set([
  'if_statement', 'for_statement', 'foreach_statement', 'while_statement',
  'do_statement', 'switch_section', 'catch_clause', 'conditional_expression',
]);

function isLogicalBinaryOp(node: Parser.SyntaxNode): boolean {
  if (node.type !== 'binary_expression') return false;
  return node.children.some((ch) => ch.type === '&&' || ch.type === '||' || ch.type === '??');
}

function incrementComplexity(type: string, node: Parser.SyntaxNode): number {
  if (CS_BRANCH_NODES.has(type)) return 1;
  if (isLogicalBinaryOp(node)) return 1;
  return 0;
}

function resolveNamespaceName(node: Parser.SyntaxNode): string | null {
  const nameNode = node.namedChildren.find(
    (ch) => ch.type === 'identifier' || ch.type === 'qualified_name',
  );
  return nameNode?.text ?? null;
}

function extractUsing(node: Parser.SyntaxNode, rawImports: RawCSharpImport[]): void {
  const nameNode = node.namedChildren.find(
    (ch) => ch.type === 'identifier' || ch.type === 'qualified_name',
  );
  if (nameNode) rawImports.push({ specifier: nameNode.text, importedSymbols: [] });
}

export interface ParsedCSharpFile {
  id: string;
  absolutePath: string;
  language: SupportedLanguage;
  loc: number;
  rawImports: RawCSharpImport[];
  cyclomaticComplexity: number;
  maxFunctionCC: number;
  avgFunctionCC: number;
  highComplexityFunctionsCount: number;
  functionCount: number;
  totalFileCC: number;
  ccMeasurementMode: CcMeasurementMode;
  namespace: string | null;
}

export function parseCSharpFile(absolutePath: string, projectRoot: string): ParsedCSharpFile | null {
  let source: string;
  try {
    source = fs.readFileSync(absolutePath, 'utf-8');
  } catch {
    return null;
  }

  let tree: Parser.Tree;
  try {
    const bufferSize = Math.max(32 * 1024, source.length * 2);
    tree = csharpParser.parse(source, undefined, { bufferSize });
  } catch {
    return null;
  }

  const rawImports: RawCSharpImport[] = [];
  const fnStack: number[] = [];
  const functionCCs: number[] = [];
  let topLevelCC = 1;
  let totalBranches = 0;
  let namespace: string | null = null;

  const traverse = (c: Parser.TreeCursor) => {
    const node = c.currentNode;
    const type = node.type;
    const isFn = CS_FUNCTION_NODES.has(type);
    if (isFn) fnStack.push(1);

    if (type === 'file_scoped_namespace_declaration' || type === 'namespace_declaration') {
      namespace = resolveNamespaceName(node) ?? namespace;
    }

    const inc = incrementComplexity(type, node);
    if (inc > 0) {
      totalBranches += inc;
      if (fnStack.length > 0) fnStack[fnStack.length - 1] += inc;
      else topLevelCC += inc;
    }

    if (type === 'using_directive') extractUsing(node, rawImports);

    if (c.gotoFirstChild()) {
      traverse(c);
      while (c.gotoNextSibling()) traverse(c);
      c.gotoParent();
    }

    if (isFn) functionCCs.push(fnStack.pop()!);
  };

  traverse(tree.walk());

  const fallbackNs = extractRegexCSharp(source, rawImports);
  if (!namespace) namespace = fallbackNs;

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
    language: 'cs',
    loc: source.split('\n').length,
    rawImports,
    cyclomaticComplexity: maxFunctionCC,
    maxFunctionCC,
    avgFunctionCC,
    highComplexityFunctionsCount,
    functionCount: functionCCs.length,
    totalFileCC,
    ccMeasurementMode: 'ast-function',
    namespace,
  };
}

export function resolveCSharpUsing(specifier: string, fileIds: Set<string>): string | null {
  if (specifier.startsWith('System') || specifier.startsWith('Microsoft')) {
    return null;
  }

  const pathLike = specifier.replace(/\./g, '/');

  for (const id of fileIds) {
    if (!id.endsWith('.cs')) continue;
    const dir = path.dirname(id).replace(/\\/g, '/');
    if (dir === pathLike || dir.endsWith('/' + pathLike)) {
      return id;
    }
  }

  return null;
}
