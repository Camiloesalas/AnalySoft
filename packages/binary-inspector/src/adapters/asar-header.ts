import { isSkippableEntry, parseSafeAsarBounds, type AsarEntry } from './asar-validation';

export interface FlatAsarFile {
  relPath: string;
  offset: number;
  size: number;
}

const MAX_EXTRACTED_FILES = 2000;

function collectFiles(node: AsarEntry, prefix: string, out: FlatAsarFile[]): boolean {
  if (!node?.files || typeof node.files !== 'object') return false;

  let truncated = false;
  for (const [name, child] of Object.entries(node.files)) {
    if (out.length >= MAX_EXTRACTED_FILES) return true;
    if (isSkippableEntry(name, child)) continue;

    const relPath = prefix ? `${prefix}/${name}` : name;
    if (child.files) {
      truncated = collectFiles(child, relPath, out) || truncated;
    } else {
      const bounds = parseSafeAsarBounds(child);
      if (bounds) out.push({ relPath, ...bounds });
    }
  }
  return truncated;
}

export function parseAsarHeader(buf: Buffer): {
  dataOffset: number;
  files: FlatAsarFile[];
  truncated: boolean;
} {
  if (buf.length < 16) throw new Error('ASAR demasiado pequeño o corrupto');
  const headerPickleSize = buf.readUInt32LE(4);
  const jsonLen = buf.readUInt32LE(12);
  const jsonEnd = 16 + jsonLen;
  const dataOffset = 8 + headerPickleSize;
  if (jsonEnd > buf.length || dataOffset < jsonEnd || dataOffset > buf.length) {
    throw new Error('Cabecera JSON ASAR truncada o inválida');
  }

  const root = JSON.parse(buf.subarray(16, jsonEnd).toString('utf-8')) as AsarEntry;
  const files: FlatAsarFile[] = [];
  const truncated = collectFiles(root, '', files);
  return { dataOffset, files, truncated };
}
