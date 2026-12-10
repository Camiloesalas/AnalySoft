import * as path from 'path';
import * as fs from 'fs';
import { detectSpringProject, classifySpringNodes } from '@analysoft/detector-spring';
import type { FrameworkStrategy } from '../framework-types';

export const springStrategy: FrameworkStrategy = {
  name: 'spring',
  check: (pkgPath, nodes, detected) => {
    const scopeDir = path.dirname(pkgPath);
    const buildFiles = ['pom.xml', 'build.gradle', 'build.gradle.kts'].map((f) =>
      path.join(scopeDir, f).replace(/\\/g, '/'),
    );
    for (const buildFile of buildFiles) {
      if (fs.existsSync(buildFile)) {
        const springResult = detectSpringProject(buildFile);
        if (springResult.isSpring || springResult.isAndroid) {
          if (springResult.isSpring) detected.push('spring');
          if (springResult.isAndroid) detected.push('android');
          classifySpringNodes(nodes, buildFile);
          break;
        }
      }
    }
  },
};
