import Parser from 'tree-sitter';
import JavaScript from 'tree-sitter-javascript';
import TypeScript from 'tree-sitter-typescript';
import * as fs from 'fs';
import * as path from 'path';
import type { SupportedLanguage } from '@analysoft/types';
import { extractExportName, extractImportSpecifier, type RawImport } from './ast-extractors';

export type { RawImport };

const jsParser = new Parser();
jsParser.setLanguage(JavaScript);

const tsParser = new Parser();
tsParser.setLanguage(TypeScript.typescript);

const tsxParser = new Parser();
tsxParser.setLanguage(TypeScript.tsx);

export interface ParsedFile {
  id: string;
  absolutePath: string;
  language: SupportedLanguage;
  loc: number;
  exports: string[];
  rawImports: RawImport[];
  cyclomaticComplexity: number;
}

const LANG_BY_EXT: Record<string, SupportedLanguage> = {
  '.ts': 'ts',
  '.tsx': 'tsx',
  '.js': 'js',
  '.jsx': 'jsx',
  '.mjs': 'js',
  '.cjs': 'js',
};

export function detectLanguage(filePath: string): SupportedLanguage | null {
  return LANG_BY_EXT[path.extname(filePath).toLowerCase()] ?? null;
}

function selectParser(language: SupportedLanguage): Parser {
  if (language === 'tsx' || language === 'jsx') return tsxParser;
  return language === 'ts' ? tsParser : jsParser;
}

const JS_BRANCH_NODES = new Set([
  'if_statement',
  'for_statement',
  'while_statement',
  'catch_clause',
  'ternary_expression',
  '&&',
  '||',
  'switch_case',
]);

export function parseSourceFile(absolutePath: string, projectRoot: string): ParsedFile | null {
  const language = detectLanguage(absolutePath);
  if (!language) return null;

  let source: string;
  let tree: Parser.Tree;
  try {
    source = fs.readFileSync(absolutePath, 'utf-8');
    const bufferSize = Math.max(32 * 1024, source.length * 2);
    tree = selectParser(language).parse(source, undefined, { bufferSize });
  } catch {
    return null;
  }

  const exports: string[] = [];
  const rawImports: RawImport[] = [];
  let cyclomaticComplexity = 1;

  const traverse = (c: Parser.TreeCursor) => {
    const node = c.currentNode;
    if (JS_BRANCH_NODES.has(node.type)) cyclomaticComplexity++;
    if (node.type === 'export_statement') extractExportName(node, exports);
    extractImportSpecifier(node, rawImports);

    if (c.gotoFirstChild()) {
      traverse(c);
      while (c.gotoNextSibling()) traverse(c);
      c.gotoParent();
    }
  };

  traverse(tree.walk());

  return {
    id: path.relative(projectRoot, absolutePath).replace(/\\/g, '/'),
    absolutePath,
    language,
    loc: source.split('\n').length,
    exports,
    rawImports,
    cyclomaticComplexity,
  };
}
