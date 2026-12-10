import * as fs from 'fs';
import * as path from 'path';
import type { SupportedLanguage } from '@analysoft/types';

export interface RawRubyImport {
  specifier: string;
  importedSymbols: string[];
  isRelative: boolean;
}

export interface ParsedRubyFile {
  id: string;
  absolutePath: string;
  language: SupportedLanguage;
  loc: number;
  rawImports: RawRubyImport[];
  cyclomaticComplexity: number;
  moduleOrClassName: string | null;
}

/**
 * Parses a single .rb file and extracts requires, module/class definitions, and complexity.
 */
export function parseRubyFile(absolutePath: string, projectRoot: string): ParsedRubyFile | null {
  let source: string;
  try {
    source = fs.readFileSync(absolutePath, 'utf-8');
  } catch {
    return null;
  }

  const rawImports: RawRubyImport[] = [];
  let cyclomaticComplexity = 1;
  let moduleOrClassName: string | null = null;

  const lines = source.split('\n');

  for (const line of lines) {
    const trimmed = line.trim();

    // Ignore comments
    if (trimmed.startsWith('#')) continue;

    // Class / Module name extraction
    const classMatch = trimmed.match(/^(?:class|module)\s+([A-Za-z0-9_:]+)/);
    if (classMatch && !moduleOrClassName) {
      moduleOrClassName = classMatch[1];
    }

    // Cyclomatic complexity
    if (/\b(if|unless|elsif|while|until|for|case|when|rescue|\&\&|\|\||\band\b|\bor\b)\b/.test(trimmed)) {
      cyclomaticComplexity++;
    }

    // Require & require_relative
    const requireMatch = trimmed.match(/\b(require|require_relative)\s+['"]([^'"]+)['"]/);
    if (requireMatch) {
      const isRelative = requireMatch[1] === 'require_relative';
      const spec = requireMatch[2];
      if (!rawImports.some(i => i.specifier === spec)) {
        rawImports.push({ specifier: spec, importedSymbols: [], isRelative });
      }
    }
  }

  const id = path.relative(projectRoot, absolutePath).replace(/\\/g, '/');
  const loc = lines.length;

  return {
    id,
    absolutePath,
    language: 'rb',
    loc,
    rawImports,
    cyclomaticComplexity,
    moduleOrClassName,
  };
}

/**
 * Resolves a Ruby require or require_relative specifier to a relative file ID.
 */
export function resolveRubyRequire(
  specifier: string,
  sourceAbsolutePath: string,
  fileIds: Set<string>,
): string | null {
  const cleanSpec = specifier.endsWith('.rb') ? specifier : `${specifier}.rb`;

  for (const id of fileIds) {
    if (id.endsWith(cleanSpec) || id.toLowerCase().endsWith(cleanSpec.toLowerCase())) {
      return id;
    }
  }

  return null;
}
