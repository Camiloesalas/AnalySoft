import * as path from 'path';
import * as fs from 'fs';
import chalk from 'chalk';
import type { AnalyzerConfig } from '@analysoft/types';

export { detectCycles } from './cycle-helpers';
export { runFrameworkDetection } from './framework-helpers';

export function loadProjectConfig(projectPath: string): AnalyzerConfig | null {
  const configPath = path.join(projectPath, '.analyzerrc.json');
  if (!fs.existsSync(configPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(configPath, 'utf-8')) as AnalyzerConfig;
  } catch {
    console.warn(chalk.yellow(`⚠️  Found .analyzerrc.json but failed to parse it.`));
    return null;
  }
}

export function resolveParentPackageJsonPaths(absPath: string, discovered: string[]): string[] {
  const result = [...discovered];
  let dir = path.dirname(absPath);
  for (let i = 0; i < 3; i++) {
    const parentPkg = path.join(dir, 'package.json');
    if (fs.existsSync(parentPkg) && !result.includes(parentPkg)) result.push(parentPkg);
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return result.length > 0 ? result : [path.join(absPath, 'package.json')];
}

function readPackageName(pkgPath: string): string | null {
  try {
    return JSON.parse(fs.readFileSync(pkgPath, 'utf-8')).name ?? null;
  } catch {
    return null;
  }
}

export function resolveProjectName(absPath: string, packageJsonPaths: string[]): string {
  return path.basename(absPath) || packageJsonPaths.map(readPackageName).find(Boolean) || 'unknown';
}
