import * as path from 'path';
import type { GraphNode } from '@analysoft/types';
import { detectNextjsProject, classifyNextjsNodes } from '@analysoft/detector-nextjs';
import { detectNestjsProject, classifyNestjsNodes } from '@analysoft/detector-nestjs';
import { detectReactNativeProject, classifyReactNativeNodes } from '@analysoft/detector-rn';
import type { FrameworkStrategy } from './framework-types';

export const nodeStrategy: FrameworkStrategy = {
  name: 'node-frameworks',
  check: (pkgPath: string, nodes: GraphNode[], detected: string[]) => {
    if (path.basename(pkgPath) !== 'package.json') return;
    const nextResult = detectNextjsProject(pkgPath);
    if (nextResult.isNextjs) {
      detected.push('nextjs');
      classifyNextjsNodes(nodes, pkgPath);
    }
    const nestResult = detectNestjsProject(pkgPath);
    if (nestResult.isNestjs) {
      detected.push('nestjs');
      classifyNestjsNodes(nodes, pkgPath);
    }
    const rnResult = detectReactNativeProject(pkgPath);
    if (rnResult.isReactNative) {
      detected.push(rnResult.isExpo ? 'expo' : 'react-native');
      classifyReactNativeNodes(nodes, pkgPath);
    }
  },
};
