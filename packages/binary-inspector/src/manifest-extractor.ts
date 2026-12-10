import * as fs from 'fs/promises';
import * as path from 'path';
import {
  parseCsprojManifest,
  parsePackageJsonManifest,
  scanSourceEndpoints,
  type ExtractedDependency,
  type ExtractedManifestSummary,
} from './manifest-parsers';

export type { ExtractedDependency, ExtractedManifestSummary };

const SOURCE_EXTS = new Set(['.js', '.ts', '.tsx', '.jsx', '.cs']);
const SKIP_DIRS = new Set(['node_modules', '.git']);

async function inspectFile(
  name: string,
  fullPath: string,
  summary: ExtractedManifestSummary,
  seenEndpoints: Set<string>,
): Promise<void> {
  if (name === 'package.json') return parsePackageJsonManifest(fullPath, summary);
  if (name.endsWith('.csproj')) return parseCsprojManifest(fullPath, summary);
  if (SOURCE_EXTS.has(path.extname(name).toLowerCase())) {
    return scanSourceEndpoints(fullPath, seenEndpoints, summary.endpoints);
  }
}

export async function extractRecoveredManifest(dir: string): Promise<ExtractedManifestSummary> {
  const summary: ExtractedManifestSummary = {
    targetFramework: null,
    mainEntry: null,
    dependencies: [],
    endpoints: [],
  };
  const seenEndpoints = new Set<string>();
  const queue = [dir];
  let scannedFiles = 0;

  while (queue.length > 0 && scannedFiles < 80) {
    const current = queue.shift()!;
    const entries = await fs.readdir(current, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      if (SKIP_DIRS.has(entry.name)) continue;
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        queue.push(full);
      } else {
        scannedFiles++;
        await inspectFile(entry.name, full, summary, seenEndpoints);
      }
    }
  }

  return summary;
}
