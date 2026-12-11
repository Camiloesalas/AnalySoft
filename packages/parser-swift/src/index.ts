import * as fs from 'fs';
import * as path from 'path';
import type { CcMeasurementMode, SupportedLanguage } from '@analysoft/types';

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
  totalFileCC: number;
  ccMeasurementMode: CcMeasurementMode;
  symbolNames: string[];
}

export function parseSwiftFile(absolutePath: string, projectRoot: string): ParsedSwiftFile | null {
  let source: string;
  try {
    source = fs.readFileSync(absolutePath, 'utf-8');
  } catch {
    return null;
  }

  const rawImports: RawSwiftImport[] = [];
  let branches = 0;
  const symbolNames: string[] = [];
  const lines = source.split('\n');

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('//')) continue;

    const importMatch = trimmed.match(
      /^import\s+(?:(?:typealias|struct|class|enum|protocol|let|var|func)\s+)?([A-Za-z0-9_.]+)/,
    );
    if (importMatch) {
      const spec = importMatch[1];
      if (!rawImports.some((i) => i.specifier === spec)) {
        rawImports.push({ specifier: spec, importedSymbols: [] });
      }
    }

    const declMatch = trimmed.match(
      /^(?:public\s+|private\s+|fileprivate\s+|internal\s+|open\s+|final\s+)*(?:class|struct|enum|protocol|actor)\s+([A-Za-z0-9_]+)/,
    );
    if (declMatch) {
      symbolNames.push(declMatch[1]);
    }

    const kwMatches = trimmed.match(/\b(?:if|guard|case|for|while|repeat|catch)\b/g);
    const opMatches = trimmed.match(/&&|\|\||\?\?/g);
    branches += (kwMatches?.length ?? 0) + (opMatches?.length ?? 0);
  }

  const totalFileCC = 1 + branches;

  return {
    id: path.relative(projectRoot, absolutePath).replace(/\\/g, '/'),
    absolutePath,
    language: 'swift',
    loc: lines.length,
    rawImports,
    cyclomaticComplexity: totalFileCC,
    totalFileCC,
    ccMeasurementMode: 'fallback-density',
    symbolNames,
  };
}

const SYSTEM_FRAMEWORKS = new Set([
  'SwiftUI', 'UIKit', 'Foundation', 'Combine', 'CoreData', 'CoreGraphics',
  'AVFoundation', 'WebKit', 'MapKit', 'UserNotifications', 'XCTest',
]);

export function resolveSwiftImport(specifier: string, fileIds: Set<string>): string | null {
  const trimmed = specifier.trim();
  if (!trimmed || SYSTEM_FRAMEWORKS.has(trimmed)) return null;

  const cleanSpec = trimmed.endsWith('.swift') ? trimmed : `${trimmed}.swift`;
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
