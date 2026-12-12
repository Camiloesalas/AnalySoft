import Parser from 'tree-sitter';
import JavaScript from 'tree-sitter-javascript';
import TypeScript from 'tree-sitter-typescript';
import * as fs from 'fs';
import * as path from 'path';
import type { CcMeasurementMode, SupportedLanguage } from '@analysoft/types';
import { extractExportName, extractImportSpecifier, type RawImport } from './ast-extractors';
import { applyTsImportElision } from './ts-import-elision';

export type { RawImport };

const jsParser = new Parser();
jsParser.setLanguage(JavaScript);

const tsParser = new Parser();
tsParser.setLanguage(TypeScript.typescript);

const tsxParser = new Parser();
tsxParser.setLanguage(TypeScript.tsx);

export interface FunctionComplexitySummary {
  maxFunctionCC: number;
  avgFunctionCC: number;
  highComplexityFunctionsCount: number;
  functionCount: number;
  totalFileCC: number;
  ccMeasurementMode: CcMeasurementMode;
}

export interface ParsedFile {
  id: string;
  absolutePath: string;
  language: SupportedLanguage;
  loc: number;
  testLoc?: number;
  exports: string[];
  rawImports: RawImport[];
  cyclomaticComplexity: number;
  maxFunctionCC?: number;
  avgFunctionCC?: number;
  highComplexityFunctionsCount?: number;
  functionCount?: number;
  totalFileCC?: number;
  ccMeasurementMode?: CcMeasurementMode;
}

export const HIGH_COMPLEXITY_FN_THRESHOLD = 15;

export function summarizeFunctionComplexities(
  functionCCs: readonly number[],
  topLevelCC: number,
  totalBranches: number,
  mode: CcMeasurementMode = 'ast-function',
): FunctionComplexitySummary {
  const totalFileCC = 1 + totalBranches;
  const functionCount = functionCCs.length;

  if (functionCount === 0) {
    const maxCC = Math.max(1, topLevelCC);
    return {
      maxFunctionCC: maxCC,
      avgFunctionCC: maxCC,
      highComplexityFunctionsCount: maxCC > HIGH_COMPLEXITY_FN_THRESHOLD ? 1 : 0,
      functionCount: 0,
      totalFileCC,
      ccMeasurementMode: mode,
    };
  }

  let maxFn = topLevelCC > 1 ? topLevelCC : 1;
  let sum = 0;
  let highCount = topLevelCC > HIGH_COMPLEXITY_FN_THRESHOLD ? 1 : 0;

  for (const cc of functionCCs) {
    if (cc > maxFn) maxFn = cc;
    sum += cc;
    if (cc > HIGH_COMPLEXITY_FN_THRESHOLD) highCount++;
  }

  return {
    maxFunctionCC: maxFn,
    avgFunctionCC: Math.round((sum / functionCount) * 10) / 10,
    highComplexityFunctionsCount: highCount,
    functionCount,
    totalFileCC,
    ccMeasurementMode: mode,
  };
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

const JS_FUNCTION_NODES = new Set([
  'function_declaration',
  'function_expression',
  'arrow_function',
  'method_definition',
  'generator_function_declaration',
  'generator_function',
]);

const JS_BRANCH_NODES = new Set([
  'if_statement',
  'for_statement',
  'for_in_statement',
  'while_statement',
  'do_statement',
  'catch_clause',
  'ternary_expression',
  '&&',
  '||',
  '??',
  'switch_case',
]);

const TS_TYPE_ONLY_DECLS = new Set([
  'type_alias_declaration',
  'interface_declaration',
  'ambient_declaration',
]);

function isTypeOnlyTypeScriptProgram(root: Parser.SyntaxNode): boolean {
  let hasTypeDecl = false;
  for (const stmt of root.namedChildren) {
    if (stmt.type === 'comment' || stmt.type === 'import_statement' || stmt.type === 'empty_statement') {
      continue;
    }
    if (TS_TYPE_ONLY_DECLS.has(stmt.type)) {
      hasTypeDecl = true;
      continue;
    }
    if (stmt.type === 'export_statement') {
      const isExplicitTypeExport = stmt.children.some((c) => !c.isNamed && c.type === 'type');
      if (isExplicitTypeExport) {
        hasTypeDecl = true;
        continue;
      }
      const decl = stmt.childForFieldName('declaration');
      if (decl && TS_TYPE_ONLY_DECLS.has(decl.type)) {
        hasTypeDecl = true;
        continue;
      }
    }
    return false;
  }
  return hasTypeDecl;
}

function collectAstFacts(tree: Parser.Tree): {
  exports: string[];
  rawImports: RawImport[];
  functionCCs: number[];
  topLevelCC: number;
  totalBranches: number;
} {
  const exports: string[] = [];
  const rawImports: RawImport[] = [];
  const fnStack: number[] = [];
  const functionCCs: number[] = [];
  let topLevelCC = 1;
  let totalBranches = 0;

  const traverse = (c: Parser.TreeCursor): void => {
    const node = c.currentNode;
    const isFn = JS_FUNCTION_NODES.has(node.type);
    if (isFn) fnStack.push(1);

    if (JS_BRANCH_NODES.has(node.type)) {
      totalBranches++;
      if (fnStack.length > 0) fnStack[fnStack.length - 1]++;
      else topLevelCC++;
    }

    if (node.type === 'export_statement') extractExportName(node, exports);
    extractImportSpecifier(node, rawImports);

    if (c.gotoFirstChild()) {
      traverse(c);
      while (c.gotoNextSibling()) traverse(c);
      c.gotoParent();
    }

    if (isFn) {
      const cc = fnStack.pop();
      if (cc !== undefined) functionCCs.push(cc);
    }
  };

  traverse(tree.walk());
  return { exports, rawImports, functionCCs, topLevelCC, totalBranches };
}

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

  const facts = collectAstFacts(tree);
  let resolvedImports = facts.rawImports;

  // TypeScript elides non-side-effect imports in pure-type files and any import whose bindings are only used as types
  if (language === 'ts' || language === 'tsx') {
    if (isTypeOnlyTypeScriptProgram(tree.rootNode)) {
      resolvedImports = facts.rawImports.map((imp) =>
        !imp.hasSideEffectOnly && (imp.edgeType === 'import' || imp.edgeType === undefined)
          ? { ...imp, edgeType: 'type-import' as const }
          : imp,
      );
    } else {
      resolvedImports = applyTsImportElision(tree.rootNode, facts.rawImports);
    }
  }

  const ccSummary = summarizeFunctionComplexities(
    facts.functionCCs,
    facts.topLevelCC,
    facts.totalBranches,
    'ast-function',
  );

  return {
    id: path.relative(projectRoot, absolutePath).replace(/\\/g, '/'),
    absolutePath,
    language,
    loc: source.split('\n').length,
    exports: facts.exports,
    rawImports: resolvedImports,
    cyclomaticComplexity: ccSummary.maxFunctionCC,
    ...ccSummary,
  };
}
