import { Injectable } from '@nestjs/common';
import type { GraphNode } from '@analysoft/types';
import { FRAMEWORK_STRATEGIES } from './detectors/framework-strategies';
import { classifyNonWebNodes } from './detectors/generic-strategy';

@Injectable()
export class FrameworkDetectorService {
  detectFrameworks(nodes: GraphNode[], packageJsonPaths: string[]): string[] {
    const detectedFrameworks: string[] = [];

    for (const pkgPath of packageJsonPaths) {
      for (const strategy of FRAMEWORK_STRATEGIES) {
        strategy.check(pkgPath, nodes, detectedFrameworks);
      }
    }

    // Additive fallback for CLIs, libraries, scripts, and multi-language crates
    classifyNonWebNodes(nodes);

    for (const node of nodes) {
      if (node.frameworkRole === null) {
        node.frameworkRole = 'unclassified';
      }
    }

    return [...new Set(detectedFrameworks)];
  }
}
