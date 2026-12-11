import * as path from 'path';
import type { GraphNode, SupportedLanguage } from '@analysoft/types';
import { parseSourceFile, type ParsedFile, type RawImport } from './parser';
import { resolveImport } from './resolver';
import { runPhpParse, runJavaParse, runPythonParse } from './lang-parsers/php-java-python';
import {
  runGoParse,
  runCSharpParse,
  runRubyParse,
  runSwiftParse,
  runRustParse,
} from './lang-parsers/other-runners';
import { resolvePhpNamespace } from '@analysoft/parser-php';
import { resolveJavaKtImport } from '@analysoft/parser-java-kt';
import { resolvePythonImport } from '@analysoft/parser-python';
import { resolveGoImport, readGoModulePath } from '@analysoft/parser-go';
import { resolveCSharpUsing } from '@analysoft/parser-csharp';
import { resolveRubyRequire } from '@analysoft/parser-ruby';
import { resolveSwiftImport } from '@analysoft/parser-swift';
import { resolveRustImport } from '@analysoft/parser-rust';

const goModuleCache = new Map<string, string | null>();

type ExtParserFn = (filePath: string, projectRoot: string, ext: string) => ParsedFile | null;

const PARSER_BY_EXT: Record<string, ExtParserFn> = {
  '.ts': (f, r) => parseSourceFile(f, r),
  '.tsx': (f, r) => parseSourceFile(f, r),
  '.js': (f, r) => parseSourceFile(f, r),
  '.jsx': (f, r) => parseSourceFile(f, r),
  '.mjs': (f, r) => parseSourceFile(f, r),
  '.cjs': (f, r) => parseSourceFile(f, r),
  '.php': (f, r) => runPhpParse(f, r),
  '.java': (f, r, e) => runJavaParse(f, r, e),
  '.kt': (f, r, e) => runJavaParse(f, r, e),
  '.kts': (f, r, e) => runJavaParse(f, r, e),
  '.py': (f, r) => runPythonParse(f, r),
  '.go': (f, r) => runGoParse(f, r),
  '.cs': (f, r) => runCSharpParse(f, r),
  '.rb': (f, r) => runRubyParse(f, r),
  '.swift': (f, r) => runSwiftParse(f, r),
  '.rs': (f, r) => runRustParse(f, r),
};

export function parseFileByExtension(filePath: string, projectRoot: string): ParsedFile | null {
  const ext = path.extname(filePath).toLowerCase();
  const runner = PARSER_BY_EXT[ext];
  return runner ? runner(filePath, projectRoot, ext) : null;
}

function getGoModule(projectRoot: string): string | null {
  if (!goModuleCache.has(projectRoot)) {
    goModuleCache.set(projectRoot, readGoModulePath(projectRoot));
  }
  return goModuleCache.get(projectRoot) ?? null;
}

type LangResolverFn = (
  spec: string,
  sourceFile: ParsedFile,
  projectRoot: string,
  fileIdsSet: Set<string>,
) => string | null;

const RESOLVER_BY_LANG: Partial<Record<SupportedLanguage, LangResolverFn>> = {
  php: (spec, _src, root, ids) => resolvePhpNamespace(spec, root, ids),
  java: (spec, _src, _root, ids) => resolveJavaKtImport(spec, ids),
  kt: (spec, _src, _root, ids) => resolveJavaKtImport(spec, ids),
  py: (spec, src, _root, ids) => resolvePythonImport(spec, ids, src.id),
  go: (spec, _src, root, ids) => resolveGoImport(spec, getGoModule(root), ids),
  cs: (spec, _src, _root, ids) => resolveCSharpUsing(spec, ids),
  rb: (spec, src, root, ids) => resolveRubyRequire(spec, src.absolutePath, ids, root),
  swift: (spec, _src, _root, ids) => resolveSwiftImport(spec, ids),
  rs: (spec, src, root, ids) => resolveRustImport(spec, src.absolutePath, ids, root),
};

const JS_TS_LANGS = new Set<SupportedLanguage>(['ts', 'tsx', 'js', 'jsx']);

export function normalizeAbsPathKey(absPath: string): string {
  const posix = absPath.replace(/\\/g, '/');
  return process.platform === 'win32' ? posix.toLowerCase() : posix;
}

export function resolveTargetNode(
  rawImport: RawImport,
  sourceFile: ParsedFile,
  projectRoot: string,
  nodeIndexByAbsPath: Map<string, GraphNode>,
  fileIdsSet: Set<string>,
  nodeIndexById: Map<string, GraphNode>,
): GraphNode | null {
  const lang = sourceFile.language;
  const spec = rawImport.specifier;

  if (JS_TS_LANGS.has(lang)) {
    const resolvedAbs = resolveImport(spec, sourceFile.absolutePath);
    if (!resolvedAbs) return null;
    return nodeIndexByAbsPath.get(normalizeAbsPathKey(resolvedAbs)) ?? null;
  }

  const resolver = RESOLVER_BY_LANG[lang];
  const resolvedId = resolver ? resolver(spec, sourceFile, projectRoot, fileIdsSet) : null;
  return resolvedId ? (nodeIndexById.get(resolvedId) ?? null) : null;
}
