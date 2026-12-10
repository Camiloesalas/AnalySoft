import * as path from 'path';
import * as fs from 'fs';

const MAX_SCAN = 30000;
const IGNORED_DIRS = new Set(['node_modules', '.git', 'dist', 'build', '.next', 'vendor', 'target']);

export function countTotalFiles(dirPath: string): number {
  let count = 0;
  const stack = [dirPath];

  while (stack.length > 0) {
    const current = stack.pop()!;
    try {
      const entries = fs.readdirSync(current, { withFileTypes: true });
      for (const entry of entries) {
        if (IGNORED_DIRS.has(entry.name)) continue;
        if (entry.isDirectory()) {
          stack.push(path.join(current, entry.name));
        } else if (entry.isFile()) {
          count++;
          if (count > MAX_SCAN) return count;
        }
      }
    } catch {
      // Skip unreadable dirs
    }
  }
  return count;
}

