import * as fs from 'fs';
import * as path from 'path';
import type { SupportedLanguage } from '@analysoft/types';

export interface RawSwiftImport {
  specifier: string;
  importedSymbols: string[];
}

export interface ParsedSwiftFile {
  id: string;
  absolutePath: string;
  language: SupportedLanguage;
  loc: number;
  rawImports: RawSwiftImport[];
  cyclomaticComplexity: number;
  symbolNames: string[];
}

/**
 * Parses a single .swift file and extracts imports, declarations, and complexity.
 */
export function parseSwiftFile(absolutePath: string, projectRoot: string): ParsedSwiftFile | null {
  let source: string;
  try {
    source = fs.readFileSync(absolutePath, 'utf-8');
  } catch {
    return null;
  }

  const rawImports: RawSwiftImport[] = [];
  let cyclomaticComplexity = 1;
  const symbolNames: string[] = [];

  const lines = source.split('\n');

  for (const line of lines) {
    const trimmed = line.trim();

    // Ignore single line comments
    if (trimmed.startsWith('//')) continue;

    // Import statements: import SwiftUI, import class Module.Class
    const importMatch = trimmed.match(/^import\s+(?:(?:typealias|struct|class|enum|protocol|let|var|func)\s+)?([A-Za-z0-9_.]+)/);
    if (importMatch) {
      const spec = importMatch[1];
      if (!rawImports.some(i => i.specifier === spec)) {
        rawImports.push({ specifier: spec, importedSymbols: [] });
      }
    }

    // Type declarations: class, struct, enum, protocol, actor
    const declMatch = trimmed.match(/^(?:public\s+|private\s+|fileprivate\s+|internal\s+|open\s+|final\s+)*(?:class|struct|enum|protocol|actor)\s+([A-Za-z0-9_]+)/);
    if (declMatch) {
      symbolNames.push(declMatch[1]);
    }

    // Cyclomatic complexity
    if (/\b(if|guard|elsif|else\s+if|switch|case|for\s+.*\s+in|while|repeat|do|catch|\&\&|\|\||\?\?)\b/.test(trimmed)) {
      cyclomaticComplexity++;
    }
  }

  const id = path.relative(projectRoot, absolutePath).replace(/\\/g, '/');
  const loc = lines.length;

  return {
    id,
    absolutePath,
    language: 'swift',
    loc,
    rawImports,
    cyclomaticComplexity,
    symbolNames,
  };
}

/**
 * Resolves a Swift import or referenced symbol specifier to a relative file ID.
 */
export function resolveSwiftImport(
  specifier: string,
  fileIds: Set<string>,
): string | null {
  // Skip standard Apple system frameworks
  const systemFrameworks = [
    'SwiftUI', 'UIKit', 'Foundation', 'Combine', 'CoreData', 'CoreGraphics',
    'AVFoundation', 'WebKit', 'MapKit', 'UserNotifications', 'XCTest'
  ];
  if (systemFrameworks.includes(specifier)) {
    return null;
  }

  const cleanSpec = specifier.endsWith('.swift') ? specifier : `${specifier}.swift`;

  for (const id of fileIds) {
    if (id.endsWith(cleanSpec) || id.toLowerCase().endsWith(cleanSpec.toLowerCase())) {
      return id;
    }
  }

  return null;
}
