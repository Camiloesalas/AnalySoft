import Parser from 'tree-sitter';
import Go from 'tree-sitter-go';
import * as fs from 'fs';
import * as path from 'path';
import type { SupportedLanguage } from '@analysoft/types';
import {
  type RawGoImport,
  processImportDeclaration,
  extractRegexGoImports,
} from './import-extractor';

export { RawGoImport };
export { resolveGoImport, readGoModulePath } from './go-resolver';

const goParser = new Parser();
goParser.setLanguage(Go);

const GO_BRANCH_NODES = new Set([
  'if_statement',
  'for_statement',
  'switch_expression_list',
  'expression_case',
  'type_case',
  'select_statement',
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
  packageName: string | null;
}

export function parseGoFile(absolutePath: string, projectRoot: string): ParsedGoFile | null {
  let source: string;
  let tree: Parser.Tree;
  try {
    source = fs.readFileSync(absolutePath, 'utf-8');
    tree = goParser.parse(source);
  } catch {
    return null;
  }

  const rawImports: RawGoImport[] = [];
  let cyclomaticComplexity = 1;
  let packageName: string | null = null;

  const traverse = (c: Parser.TreeCursor) => {
    const node = c.currentNode;
    if (node.type === 'package_clause') {
      const pkgIdent = node.namedChildren.find((ch) => ch.type === 'package_identifier');
      if (pkgIdent) packageName = pkgIdent.text;
    }

    cyclomaticComplexity += incrementComplexity(node.type, node);
    if (node.type === 'import_declaration') processImportDeclaration(node, rawImports);

    if (c.gotoFirstChild()) {
      traverse(c);
      while (c.gotoNextSibling()) traverse(c);
      c.gotoParent();
    }
  };

  traverse(tree.walk());
  extractRegexGoImports(source, rawImports);

  return {
    id: path.relative(projectRoot, absolutePath).replace(/\\/g, '/'),
    absolutePath,
    language: 'go',
    loc: source.split('\n').length,
    rawImports,
    cyclomaticComplexity,
    packageName,
  };
}
