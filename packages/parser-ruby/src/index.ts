import * as fs from 'fs';
import * as path from 'path';
import type { CcMeasurementMode, SupportedLanguage } from '@analysoft/types';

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
  totalFileCC: number;
  ccMeasurementMode: CcMeasurementMode;
  moduleOrClassName: string | null;
}

export function parseRubyFile(absolutePath: string, projectRoot: string): ParsedRubyFile | null {
  let source: string;
  try {
    source = fs.readFileSync(absolutePath, 'utf-8');
  } catch {
    return null;
  }

  const rawImports: RawRubyImport[] = [];
  let branches = 0;
  let moduleOrClassName: string | null = null;
  const lines = source.split('\n');

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const classMatch = trimmed.match(/^(?:class|module)\s+([A-Za-z0-9_:]+)/);
    if (classMatch && !moduleOrClassName) {
      moduleOrClassName = classMatch[1];
    }

    const kwMatches = trimmed.match(/\b(?:if|unless|elsif|while|until|for|when|rescue|and|or)\b/g);
    const opMatches = trimmed.match(/&&|\|\|/g);
    branches += (kwMatches?.length ?? 0) + (opMatches?.length ?? 0);

    const requireMatch = trimmed.match(/\b(require|require_relative)\s+['"]([^'"]+)['"]/);
    if (requireMatch) {
      const isRelative = requireMatch[1] === 'require_relative';
      const spec = requireMatch[2];
      if (!rawImports.some((i) => i.specifier === spec)) {
        rawImports.push({ specifier: spec, importedSymbols: [], isRelative });
      }
    }
  }

  const totalFileCC = 1 + branches;

  return {
    id: path.relative(projectRoot, absolutePath).replace(/\\/g, '/'),
    absolutePath,
    language: 'rb',
    loc: lines.length,
    rawImports,
    cyclomaticComplexity: totalFileCC,
    totalFileCC,
    ccMeasurementMode: 'fallback-density',
    moduleOrClassName,
  };
}

export function resolveRubyRequire(
  specifier: string,
  sourceAbsolutePath: string,
  fileIds: Set<string>,
  projectRoot?: string,
): string | null {
  const trimmed = specifier.trim();
  if (!trimmed) return null;
  const cleanSpec = trimmed.endsWith('.rb') ? trimmed : `${trimmed}.rb`;

  if (projectRoot && sourceAbsolutePath) {
    const sourceDir = path.dirname(sourceAbsolutePath);
    const relCandidate = path
      .relative(projectRoot, path.resolve(sourceDir, cleanSpec))
      .replace(/\\/g, '/');
    if (fileIds.has(relCandidate)) return relCandidate;
  }

  if (fileIds.has(cleanSpec)) return cleanSpec;

  const cleanLower = cleanSpec.toLowerCase();
  const suffixed = `/${cleanLower}`;
  for (const id of fileIds) {
    const lower = id.toLowerCase();
    if (lower === cleanLower || lower.endsWith(suffixed)) {
      return id;
    }
  }

  return null;
}
