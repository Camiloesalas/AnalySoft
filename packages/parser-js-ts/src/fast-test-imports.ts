import * as fs from 'fs';
import * as path from 'path';
import type { SupportedLanguage } from '@analysoft/types';
import type { ParsedFile, RawImport } from './parser';

const LANG_BY_EXT: Record<string, SupportedLanguage> = {
  '.ts': 'ts',
  '.tsx': 'tsx',
  '.js': 'js',
  '.jsx': 'jsx',
  '.mjs': 'js',
  '.cjs': 'js',
  '.py': 'py',
  '.go': 'go',
  '.cs': 'cs',
  '.java': 'java',
  '.kt': 'kt',
  '.kts': 'kt',
  '.php': 'php',
  '.rb': 'rb',
  '.swift': 'swift',
  '.rs': 'rs',
};

function collectRegexSpecifiers(
  source: string,
  patterns: readonly RegExp[],
): RawImport[] {
  const seen = new Set<string>();
  const rawImports: RawImport[] = [];

  for (const baseRe of patterns) {
    const re = new RegExp(baseRe.source, baseRe.flags);
    let match: RegExpExecArray | null;
    while ((match = re.exec(source)) !== null) {
      const spec = (match[1] ?? match[2] ?? '').trim();
      if (!spec || seen.has(spec)) continue;
      seen.add(spec);
      rawImports.push({
        specifier: spec,
        importedSymbols: [],
        isDynamic: false,
        edgeType: 'import',
      });
    }
  }
  return rawImports;
}

const JS_TS_TEST_PATTERNS: readonly RegExp[] = [
  /^\s*(?:import|export)\b[^;]*?\bfrom\s*['"]([^'"]+)['"]/gm,
  /^\s*import\s*['"]([^'"]+)['"]/gm,
  /\b(?:require|import)\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
];

const PATTERNS_BY_LANG: Partial<Record<SupportedLanguage, readonly RegExp[]>> = {
  ts: JS_TS_TEST_PATTERNS,
  tsx: JS_TS_TEST_PATTERNS,
  js: JS_TS_TEST_PATTERNS,
  jsx: JS_TS_TEST_PATTERNS,
  py: [/^\s*from\s+([A-Za-z0-9_.]+)\s+import\b/gm, /^\s*import\s+([A-Za-z0-9_.]+)/gm],
  go: [/^\s*(?:import\s+)?(?:[A-Za-z0-9_.]+\s+)?"([^"]+)"/gm],
  cs: [/^\s*(?:global\s+)?using\s+(?:static\s+)?([A-Za-z0-9_.]+)\s*;/gm],
  java: [/^\s*import\s+(?:static\s+)?([A-Za-z0-9_.]+)\s*;/gm],
  kt: [/^\s*import\s+([A-Za-z0-9_.]+)/gm],
  php: [/^\s*use\s+([A-Za-z0-9_\\]+)/gm],
  rb: [/\brequire(?:_relative)?\s*\(?\s*['"]([^'"]+)['"]/g],
  swift: [/^\s*(?:@[A-Za-z0-9_]+\s+)*import\s+([A-Za-z0-9_.]+)/gm],
  rs: [/\b((?:crate|super|self)::[A-Za-z0-9_:]+)/g],
};

/**
 * Lightweight regex-only import extractor for excluded test files.
 * Avoids running full Tree-sitter AST and cyclomatic complexity on hundreds/thousands of tests
 * while accurately tracking `testDependents` for production modules.
 */
export function extractFastTestImports(
  absolutePath: string,
  projectRoot: string,
): ParsedFile | null {
  const ext = path.extname(absolutePath).toLowerCase();
  const language = LANG_BY_EXT[ext];
  if (!language) return null;

  let source: string;
  try {
    source = fs.readFileSync(absolutePath, 'utf-8');
  } catch {
    return null;
  }

  const patterns = PATTERNS_BY_LANG[language] ?? JS_TS_TEST_PATTERNS;
  const rawImports = collectRegexSpecifiers(source, patterns);

  return {
    id: path.relative(projectRoot, absolutePath).replace(/\\/g, '/'),
    absolutePath,
    language,
    loc: 0,
    exports: [],
    rawImports,
    cyclomaticComplexity: 1,
  };
}
