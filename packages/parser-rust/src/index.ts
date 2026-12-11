import * as fs from 'fs';
import * as path from 'path';
import type { CcMeasurementMode, SupportedLanguage } from '@analysoft/types';
import {
  analyzeRustFunctionComplexity,
  extractRustImports,
  splitRustTestCode,
} from './rust-scanner';

export { stripRustCommentsAndStrings, splitRustTestCode } from './rust-scanner';

export interface RawRustImport {
  specifier: string;
  importedSymbols: string[];
}

export interface ParsedRustFile {
  id: string;
  absolutePath: string;
  language: SupportedLanguage;
  loc: number;
  testLoc: number;
  rawImports: RawRustImport[];
  cyclomaticComplexity: number;
  maxFunctionCC: number;
  avgFunctionCC: number;
  highComplexityFunctionsCount: number;
  functionCount: number;
  totalFileCC: number;
  ccMeasurementMode: CcMeasurementMode;
  symbolNames: string[];
}

export function parseRustFile(absolutePath: string, projectRoot: string): ParsedRustFile | null {
  let source: string;
  try {
    source = fs.readFileSync(absolutePath, 'utf-8');
  } catch {
    return null;
  }

  const { productionCode, productionLoc, testLoc } = splitRustTestCode(source);
  const importSpecs = extractRustImports(productionCode);
  const rawImports: RawRustImport[] = importSpecs.map((specifier) => ({
    specifier,
    importedSymbols: [],
  }));

  const symbolNames: string[] = [];
  const declRe =
    /(?:^|\n)\s*(?:pub(?:\s*\([^)]*\))?\s+)*(?:struct|enum|trait|union|type)\s+([A-Za-z_][A-Za-z0-9_]*)/g;
  let declMatch: RegExpExecArray | null;
  while ((declMatch = declRe.exec(productionCode)) !== null) {
    symbolNames.push(declMatch[1]);
  }

  const ccSummary = analyzeRustFunctionComplexity(productionCode);
  const id = path.relative(projectRoot, absolutePath).replace(/\\/g, '/');

  return {
    id,
    absolutePath,
    language: 'rs',
    loc: productionLoc,
    testLoc,
    rawImports,
    cyclomaticComplexity: ccSummary.maxFunctionCC,
    ...ccSummary,
    ccMeasurementMode: ccSummary.functionCount > 0 ? 'heuristic-function' : 'fallback-density',
    symbolNames,
  };
}

function findCrateSrcRoot(sourceRelPosix: string): string {
  const srcSegmentIdx = sourceRelPosix.lastIndexOf('/src/');
  if (srcSegmentIdx !== -1) {
    return sourceRelPosix.slice(0, srcSegmentIdx + 4);
  }
  if (sourceRelPosix.startsWith('src/')) {
    return 'src';
  }
  return '';
}

function getModuleBaseDir(sourceRelPosix: string): string {
  const dir = path.posix.dirname(sourceRelPosix);
  const base = path.posix.basename(sourceRelPosix);
  if (base === 'mod.rs' || base === 'lib.rs' || base === 'main.rs') {
    return dir === '.' ? '' : dir;
  }
  const stem = base.replace(/\.rs$/i, '');
  return dir === '.' ? stem : `${dir}/${stem}`;
}

function matchCandidateSegments(
  baseDir: string,
  segments: string[],
  fileIds: Set<string>,
): string | null {
  // Try longest to shortest prefix so `crate::notifications::Notification` resolves to `src/notifications.rs`
  for (let len = segments.length; len >= 1; len--) {
    const subPath = segments.slice(0, len).join('/');
    const prefix = baseDir ? `${baseDir}/${subPath}` : subPath;
    const fileCand = `${prefix}.rs`;
    if (fileIds.has(fileCand)) return fileCand;
    const modCand = `${prefix}/mod.rs`;
    if (fileIds.has(modCand)) return modCand;
  }
  return null;
}

/**
 * Resolves internal Rust imports (`crate::`, `super::`, `self::`, `mod`) strictly
 * within the owning crate/module directory — never matching external crates or arbitrary basenames.
 */
export function resolveRustImport(
  specifier: string,
  sourceAbsolutePath: string,
  fileIds: Set<string>,
  projectRoot?: string,
): string | null {
  const trimmed = specifier.trim().replace(/::\*$/, '');
  if (!trimmed) return null;

  const isCrate = trimmed.startsWith('crate::');
  const isSuper = trimmed.startsWith('super::');
  const isSelf = trimmed.startsWith('self::');

  if (!isCrate && !isSuper && !isSelf) {
    // External crate (std, tokio, serde, anyhow, etc.) — never match local filenames by basename
    return null;
  }

  const sourceRel = projectRoot
    ? path.relative(projectRoot, sourceAbsolutePath).replace(/\\/g, '/')
    : sourceAbsolutePath.replace(/\\/g, '/');

  if (isCrate) {
    const rest = trimmed.slice('crate::'.length).replace(/::+$/, '');
    if (!rest) return null;
    const segments = rest.split('::').filter((s) => s && s !== '*' && s !== 'self');
    if (segments.length === 0) return null;
    const crateSrcRoot = findCrateSrcRoot(sourceRel);
    return matchCandidateSegments(crateSrcRoot, segments, fileIds);
  }

  if (isSelf) {
    const rest = trimmed.slice('self::'.length).replace(/::+$/, '');
    if (!rest) return null;
    const segments = rest.split('::').filter((s) => s && s !== '*' && s !== 'self');
    if (segments.length === 0) return null;
    const modDir = getModuleBaseDir(sourceRel);
    const direct = matchCandidateSegments(modDir, segments, fileIds);
    if (direct) return direct;
    const siblingDir = path.posix.dirname(sourceRel);
    return matchCandidateSegments(siblingDir === '.' ? '' : siblingDir, segments, fileIds);
  }

  // super::...
  let rest = trimmed;
  let currentDir = path.posix.dirname(sourceRel);
  if (currentDir === '.') currentDir = '';
  const baseName = path.posix.basename(sourceRel);
  let superSteps = 0;

  while (rest.startsWith('super::')) {
    superSteps++;
    rest = rest.slice('super::'.length);
  }
  rest = rest.replace(/::+$/, '');
  if (!rest) return null;

  // For regular file `src/a/b.rs`, first `super::` is `src/a`; for `src/a/mod.rs`, first `super::` is `src`
  const levelsUp = baseName === 'mod.rs' ? superSteps : Math.max(0, superSteps - 1);
  for (let i = 0; i < levelsUp; i++) {
    currentDir = currentDir.includes('/') ? currentDir.slice(0, currentDir.lastIndexOf('/')) : '';
  }

  const segments = rest.split('::').filter((s) => s && s !== '*' && s !== 'self');
  if (segments.length === 0) return null;
  const direct = matchCandidateSegments(currentDir, segments, fileIds);
  if (direct) return direct;

  // Fallback for `use super::Symbol;` where Symbol is defined in the parent module file itself
  if (currentDir) {
    const parentFile = `${currentDir}.rs`;
    if (parentFile !== sourceRel && fileIds.has(parentFile)) return parentFile;
    const parentMod = `${currentDir}/mod.rs`;
    if (parentMod !== sourceRel && fileIds.has(parentMod)) return parentMod;
  }

  return null;
}
