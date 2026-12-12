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

/**
 * Strips Swift block comments, line comments, and quoted string literals
 * while preserving line breaks so regex-based scanning avoids false hits.
 */
function stripSwiftCommentsAndStrings(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/\/\/[^\n]*/g, '')
    .replace(/"""[\s\S]*?"""/g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/"(?:\\.|[^"\\])*"/g, '""');
}

function stripParenthesizedGroups(line: string): string {
  let prev = line;
  let next = prev.replace(/\([^()]*\)/g, '');
  while (next !== prev) {
    prev = next;
    next = prev.replace(/\([^()]*\)/g, '');
  }
  return next;
}

function countSwiftLineBranches(trimmed: string, pendingSwitchCase: boolean): {
  branches: number;
  nextPendingCase: boolean;
} {
  const kwMatches = trimmed.match(/\b(?:if|guard|for|while|repeat|catch)\b/g);
  const opMatches = trimmed.match(/&&|\|\||\?\?/g);
  let branches = (kwMatches?.length ?? 0) + (opMatches?.length ?? 0);

  const withoutParens = stripParenthesizedGroups(trimmed);
  let nextPendingCase = pendingSwitchCase;

  if (/^case\b/.test(withoutParens)) {
    const isRawEnumAssign = /^case\s+[A-Za-z_]\w*\s*=/.test(withoutParens);
    const hasSwitchColon = /:(?:\s*$|\s+\S)/.test(withoutParens);
    if (!isRawEnumAssign && hasSwitchColon) {
      branches += 1;
      nextPendingCase = false;
    } else if (!isRawEnumAssign && /(?:,\s*$|\bwhere\b)/.test(withoutParens)) {
      nextPendingCase = true;
    } else {
      nextPendingCase = false;
    }
  } else if (pendingSwitchCase) {
    if (/:(?:\s*$|\s+\S)/.test(withoutParens)) {
      branches += 1;
      nextPendingCase = false;
    } else if (/^}|^(?:func|var|let|return|break|default)\b/.test(withoutParens)) {
      nextPendingCase = false;
    }
  }

  return { branches, nextPendingCase };
}

export function parseSwiftFile(absolutePath: string, projectRoot: string): ParsedSwiftFile | null {
  let source: string;
  try {
    source = fs.readFileSync(absolutePath, 'utf-8');
  } catch {
    return null;
  }

  const rawImports: RawSwiftImport[] = [];
  const symbolNames: string[] = [];
  const rawLines = source.split('\n');
  const cleanedLines = stripSwiftCommentsAndStrings(source).split('\n');
  let branches = 0;
  let pendingSwitchCase = false;

  for (const line of cleanedLines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const importMatch = trimmed.match(
      /^(?:@[A-Za-z0-9_]+\s+)*import\s+(?:(?:typealias|struct|class|enum|protocol|let|var|func)\s+)?([A-Za-z0-9_.]+)/,
    );
    if (importMatch) {
      const spec = importMatch[1];
      if (!rawImports.some((i) => i.specifier === spec)) {
        rawImports.push({ specifier: spec, importedSymbols: [] });
      }
    }

    const declMatch = trimmed.match(
      /^(?:@[A-Za-z0-9_]+(?:\([^)]*\))?\s+)*(?:public\s+|private\s+|fileprivate\s+|internal\s+|open\s+|final\s+|indirect\s+)*(?:class|struct|enum|protocol|actor)\s+([A-Za-z0-9_]+)/,
    );
    if (declMatch) {
      symbolNames.push(declMatch[1]);
    }

    const lineResult = countSwiftLineBranches(trimmed, pendingSwitchCase);
    branches += lineResult.branches;
    pendingSwitchCase = lineResult.nextPendingCase;
  }

  const totalFileCC = 1 + branches;

  return {
    id: path.relative(projectRoot, absolutePath).replace(/\\/g, '/'),
    absolutePath,
    language: 'swift',
    loc: rawLines.length,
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
  'Network', 'Security', 'CryptoKit', 'Dispatch', 'os', 'CoreLocation',
  'SwiftData', 'StoreKit', 'Photos', 'PhotosUI', 'BackgroundTasks',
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
