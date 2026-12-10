import { Injectable } from '@nestjs/common';
import type { GraphNode } from '@analysoft/types';
import { FRAMEWORK_STRATEGIES } from './detectors/framework-strategies';

@Injectable()
export class FrameworkDetectorService {
  detectFrameworks(nodes: GraphNode[], packageJsonPaths: string[]): string[] {
    const detectedFrameworks: string[] = [];

    for (const pkgPath of packageJsonPaths) {
      for (const strategy of FRAMEWORK_STRATEGIES) {
        strategy.check(pkgPath, nodes, detectedFrameworks);
      }
    }

    for (const node of nodes) {
      if (node.frameworkRole === null) {
        node.frameworkRole = 'unclassified';
      }
    }

    return [...new Set(detectedFrameworks)];
  }
}
