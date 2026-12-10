import * as path from 'path';
import * as fs from 'fs';
import { detectLaravelProject, classifyLaravelNodes } from '@analysoft/detector-laravel';
import type { FrameworkStrategy } from '../framework-types';

export const laravelStrategy: FrameworkStrategy = {
  name: 'laravel',
  check: (pkgPath, nodes, detected) => {
    const composerPath = path.join(path.dirname(pkgPath), 'composer.json').replace(/\\/g, '/');
    if (fs.existsSync(composerPath)) {
      const laravelResult = detectLaravelProject(composerPath);
      if (laravelResult.isLaravel) {
        detected.push('laravel');
        classifyLaravelNodes(nodes, composerPath);
      }
    }
  },
};
