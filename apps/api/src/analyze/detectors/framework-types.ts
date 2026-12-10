import type { GraphNode } from '@analysoft/types';

export interface FrameworkStrategy {
  name: string;
  check: (pkgPath: string, nodes: GraphNode[], detected: string[]) => void;
}
