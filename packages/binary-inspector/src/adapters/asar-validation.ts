import * as path from 'path';

export interface AsarEntry {
  size?: number;
  offset?: string;
  files?: Record<string, AsarEntry>;
  unpacked?: boolean;
}

const SKIP_DIRS = new Set(['node_modules', '.git']);
const UNSAFE_NAME_RE = /^(\.\.?|)$|[/\\]/;

export function isSkippableEntry(name: string, child: unknown): boolean {
  if (!child || typeof child !== 'object') return true;
  return SKIP_DIRS.has(name) || UNSAFE_NAME_RE.test(name);
}

export function parseSafeAsarBounds(child: AsarEntry): { offset: number; size: number } | null {
  if (child.unpacked) return null;
  const offset = Number(child.offset);
  const size = Number(child.size);
  const ok = [
    child.offset !== undefined,
    child.size !== undefined,
    Number.isSafeInteger(offset),
    offset >= 0,
    Number.isSafeInteger(size),
    size >= 0,
  ].every(Boolean);
  return ok ? { offset, size } : null;
}

export function isSafeExtractSlice(
  rootDir: string,
  targetPath: string,
  start: number,
  end: number,
  dataOffset: number,
  bufLen: number,
): boolean {
  const rel = path.relative(rootDir, targetPath);
  return [
    rel !== '',
    !rel.startsWith('..'),
    !path.isAbsolute(rel),
    start >= dataOffset,
    end <= bufLen,
  ].every(Boolean);
}
