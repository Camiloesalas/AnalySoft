import * as fs from 'fs/promises';
import * as path from 'path';

const SOURCE_EXTS = new Set(['.cs', '.ts', '.tsx', '.js', '.jsx', '.java', '.py']);
const MAX_SAMPLE_FILES = 40;
const DECL_REGEX = /\b(?:class|interface|struct|enum|function|def)\s+([A-Za-z_$][A-Za-z0-9_$]*)/g;
const OBFUSCATED_ID = /^(?:[a-z]{1,2}\d*|_0x[0-9a-f]+)$/i;

async function collectSampleFiles(dir: string, out: string[]): Promise<void> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (out.length >= MAX_SAMPLE_FILES) break;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await collectSampleFiles(full, out);
    } else if (SOURCE_EXTS.has(path.extname(entry.name).toLowerCase())) {
      out.push(full);
    }
  }
}

export async function estimateReadabilityScore(dir: string): Promise<number | null> {
  const files: string[] = [];
  try {
    await collectSampleFiles(dir, files);
  } catch {
    return null;
  }
  if (files.length === 0) return null;

  let totalIds = 0;
  let readableIds = 0;

  for (const filePath of files) {
    const content = await fs.readFile(filePath, 'utf-8').catch(() => '');
    DECL_REGEX.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = DECL_REGEX.exec(content)) !== null) {
      totalIds++;
      if (match[1].length >= 3 && !OBFUSCATED_ID.test(match[1])) readableIds++;
    }
  }

  return totalIds === 0 ? 50 : Math.round((readableIds / totalIds) * 100);
}
