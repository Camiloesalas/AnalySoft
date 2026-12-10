import Parser from 'tree-sitter';
import CSharp from 'tree-sitter-c-sharp';
import * as fs from 'fs';
import * as path from 'path';
import type { SupportedLanguage } from '@analysoft/types';
import { type RawCSharpImport, extractRegexCSharp } from './csharp-regex';

export { RawCSharpImport };

const csharpParser = new Parser();
csharpParser.setLanguage(CSharp);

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
    tree = csharpParser.parse(source);
  } catch {
    return null;
  }

  const rawImports: RawCSharpImport[] = [];
  let cyclomaticComplexity = 1;
  let namespace: string | null = null;

  const cursor = tree.walk();

  const traverse = (c: Parser.TreeCursor) => {
    const node = c.currentNode;
    const type = node.type;

    if (type === 'file_scoped_namespace_declaration' || type === 'namespace_declaration') {
      namespace = resolveNamespaceName(node) ?? namespace;
    }

    cyclomaticComplexity += incrementComplexity(type, node);

    if (type === 'using_directive') extractUsing(node, rawImports);

    if (c.gotoFirstChild()) {
      traverse(c);
      while (c.gotoNextSibling()) traverse(c);
      c.gotoParent();
    }
  };

  traverse(cursor);

  const fallbackNs = extractRegexCSharp(source, rawImports);
  if (!namespace) namespace = fallbackNs;

  const id = path.relative(projectRoot, absolutePath).replace(/\\/g, '/');
  const loc = source.split('\n').length;

  return {
    id,
    absolutePath,
    language: 'cs',
    loc,
    rawImports,
    cyclomaticComplexity,
    namespace,
  };
}

export function resolveCSharpUsing(
  specifier: string,
  fileIds: Set<string>,
): string | null {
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
