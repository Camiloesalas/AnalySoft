import * as path from 'path';
import * as fs from 'fs';
import { detectDjangoProject, classifyDjangoNodes } from '@analysoft/detector-django';
import type { FrameworkStrategy } from '../framework-types';

export const djangoStrategy: FrameworkStrategy = {
  name: 'django-fastapi',
  check: (pkgPath, nodes, detected) => {
    const scopeDir = path.dirname(pkgPath);
    const pyManifests = ['requirements.txt', 'pyproject.toml', 'Pipfile', 'setup.py', 'manage.py'].map((f) =>
      path.join(scopeDir, f).replace(/\\/g, '/'),
    );
    for (const pyFile of pyManifests) {
      if (fs.existsSync(pyFile)) {
        const pyResult = detectDjangoProject(pyFile);
        if (pyResult.isDjango || pyResult.isFastApi) {
          if (pyResult.isDjango) detected.push('django');
          if (pyResult.isFastApi) detected.push('fastapi');
          classifyDjangoNodes(nodes, pyFile);
          break;
        }
      }
    }
  },
};
