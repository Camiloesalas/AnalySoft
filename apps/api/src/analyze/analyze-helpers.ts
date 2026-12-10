import * as path from 'path';
import * as fs from 'fs';
import { Logger } from '@nestjs/common';
import type { AnalyzerConfig } from '@analysoft/types';

export { validateAndSandboxPath, countTotalFiles } from './helpers/path-sandbox';
export { detectGraphCycles } from './helpers/cycle-detector';

export function loadProjectConfig(projectPath: string, logger: Logger): AnalyzerConfig | null {
  const configPath = path.join(projectPath, '.analyzerrc.json');
  if (!fs.existsSync(configPath)) return null;

  try {
    const raw = fs.readFileSync(configPath, 'utf-8');
    const parsed = JSON.parse(raw) as AnalyzerConfig;
    logger.log(`Loaded .analyzerrc.json from: ${configPath}`);
    return parsed;
  } catch (err) {
    logger.warn(
      `Found .analyzerrc.json but failed to parse it: ${err instanceof Error ? err.message : String(err)}`,
    );
    return null;
  }
}
