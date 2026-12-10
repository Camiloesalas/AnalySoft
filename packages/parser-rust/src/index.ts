import * as fs from 'fs';
import * as path from 'path';
import type { SupportedLanguage } from '@analysoft/types';

export interface RawRustImport {
  specifier: string;
  importedSymbols: string[];
}

export interface ParsedRustFile {
  id: string;
  absolutePath: string;
  language: SupportedLanguage;
  loc: number;
  rawImports: RawRustImport[];
  cyclomaticComplexity: number;
  symbolNames: string[];
}

/**
 * Parses a single .rs file and extracts `use` imports, `mod` declarations, type symbols, and complexity.
 */
export function parseRustFile(absolutePath: string, projectRoot: string): ParsedRustFile | null {
  let source: string;
  try {
    source = fs.readFileSync(absolutePath, 'utf-8');
  } catch {
    return null;
  }

  const rawImports: RawRustImport[] = [];
  let cyclomaticComplexity = 1;
  const symbolNames: string[] = [];

  const lines = source.split('\n');

  for (const line of lines) {
    const trimmed = line.trim();

    // Ignore single line comments
    if (trimmed.startsWith('//')) continue;

    // Use statements: use crate::models::User; use super::*; use actix_web::web;
    const useMatch = trimmed.match(/^pub\s+use\s+([A-Za-z0-9_:]+)|^use\s+([A-Za-z0-9_:]+)/);
    if (useMatch) {
      const spec = useMatch[1] || useMatch[2];
      if (spec && !rawImports.some(i => i.specifier === spec)) {
        rawImports.push({ specifier: spec, importedSymbols: [] });
      }
    }

    // Mod statements: mod handlers; pub mod models;
    const modMatch = trimmed.match(/^(?:pub\s+)?mod\s+([A-Za-z0-9_]+);/);
    if (modMatch) {
      const modName = modMatch[1];
      if (!rawImports.some(i => i.specifier === modName)) {
        rawImports.push({ specifier: `crate::${modName}`, importedSymbols: [] });
      }
    }

    // Type declarations: struct, enum, fn, trait
    const declMatch = trimmed.match(/^(?:pub(?:\(crate\)\)?)\s+)*(?:struct|enum|trait|union|type)\s+([A-Za-z0-9_]+)/);
    if (declMatch) {
      symbolNames.push(declMatch[1]);
    }

    // Cyclomatic complexity
    if (/\b(if|else\s+if|match|for|while|loop|\&\&|\|\||\?)\b/.test(trimmed)) {
      cyclomaticComplexity++;
    }
  }

  const id = path.relative(projectRoot, absolutePath).replace(/\\/g, '/');
  const loc = lines.length;

  return {
    id,
    absolutePath,
    language: 'rs',
    loc,
    rawImports,
    cyclomaticComplexity,
    symbolNames,
  };
}

/**
 * Resolves a Rust `use` specifier or module declaration to a relative file ID.
 */
export function resolveRustImport(
  specifier: string,
  sourceAbsolutePath: string,
  fileIds: Set<string>,
): string | null {
  // Skip std or external crates (no crate:: or super:: or self::)
  if (
    specifier.startsWith('std::') ||
    specifier.startsWith('core::') ||
    specifier.startsWith('alloc::') ||
    specifier.startsWith('actix_web::') ||
    specifier.startsWith('axum::') ||
    specifier.startsWith('tokio::') ||
    specifier.startsWith('serde::')
  ) {
    return null;
  }

  // Convert crate::models::user -> models/user.rs or models/user/mod.rs
  let relativePath = specifier
    .replace(/^crate::/, '')
    .replace(/^super::/, '')
    .replace(/^self::/, '')
    .replace(/::/g, '/');

  for (const id of fileIds) {
    if (
      id.endsWith(`${relativePath}.rs`) ||
      id.endsWith(`${relativePath}/mod.rs`) ||
      id.toLowerCase().endsWith(`${relativePath.toLowerCase()}.rs`)
    ) {
      return id;
    }
  }

  return null;
}
