import type { GraphNode } from '@analysoft/types';
import { detectNextjsProject, classifyNextjsNodes } from '@analysoft/detector-nextjs';
import { detectNestjsProject, classifyNestjsNodes } from '@analysoft/detector-nestjs';
import { detectReactNativeProject, classifyReactNativeNodes } from '@analysoft/detector-rn';

type DetectorStep = (nodes: GraphNode[], pkgPath: string) => string | null;

const CLI_DETECTORS: DetectorStep[] = [
  (nodes, pkg) => {
    if (!detectNextjsProject(pkg).isNextjs) return null;
    classifyNextjsNodes(nodes, pkg);
    return 'nextjs';
  },
  (nodes, pkg) => {
    if (!detectNestjsProject(pkg).isNestjs) return null;
    classifyNestjsNodes(nodes, pkg);
    return 'nestjs';
  },
  (nodes, pkg) => {
    const rn = detectReactNativeProject(pkg);
    if (!rn.isReactNative) return null;
    classifyReactNativeNodes(nodes, pkg);
    return rn.isExpo ? 'expo' : 'react-native';
  },
];

export function runFrameworkDetection(nodes: GraphNode[], packageJsonPaths: string[]): string[] {
  const detected: string[] = [];
  for (const pkgPath of packageJsonPaths) {
    for (const detect of CLI_DETECTORS) {
      const name = detect(nodes, pkgPath);
      if (name) detected.push(name);
    }
  }
  return [...new Set(detected)];
}

