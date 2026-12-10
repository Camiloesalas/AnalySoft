/**
 * architecture-detector.ts
 * Extracted from core/src/index.ts to reduce cyclomatic complexity.
 */

import type { GraphNode, GraphEdge, ArchitecturePattern } from '@analysoft/types';
import { scoreLayered } from './patterns/score-layered';
import { scoreHexagonal } from './patterns/score-hexagonal';
import { scoreMicroservices, scoreSpaghetti } from './patterns/score-patterns';

interface ArchitectureScores {
  layered: number;
  hexagonal: number;
  microservices: number;
  spaghetti: number;
}

function computeScores(
  nodes: GraphNode[],
  edges: GraphEdge[],
  packageScopes: string[],
): ArchitectureScores {
  return {
    layered: scoreLayered(nodes, edges),
    hexagonal: scoreHexagonal(nodes, edges),
    microservices: scoreMicroservices(nodes, edges, packageScopes),
    spaghetti: scoreSpaghetti(nodes, edges),
  };
}

function rankScores(scores: ArchitectureScores): [keyof ArchitectureScores, number][] {
  return (Object.entries(scores) as [keyof ArchitectureScores, number][])
    .sort((a, b) => b[1] - a[1]);
}

function resolvePattern(
  best: [keyof ArchitectureScores, number],
  second: [keyof ArchitectureScores, number] | undefined,
): { pattern: ArchitecturePattern; confidence: number } {
  if (best[1] < 50) {
    return { pattern: 'unclassified', confidence: best[1] };
  }
  if (second && best[1] - second[1] < 10 && second[1] >= 50) {
    return {
      pattern: `hybrid:${best[0]}+${second[0]}` as ArchitecturePattern,
      confidence: Math.round((best[1] + second[1]) / 2),
    };
  }
  return { pattern: best[0] as ArchitecturePattern, confidence: best[1] };
}

export function detectArchitecture(
  nodes: GraphNode[],
  edges: GraphEdge[],
  packageScopes: string[],
): { pattern: ArchitecturePattern; confidence: number } {
  if (nodes.length === 0) return { pattern: 'unclassified', confidence: 0 };

  const scores = computeScores(nodes, edges, packageScopes);
  const [best, second] = rankScores(scores);
  return resolvePattern(best, second);
}

export type { ArchitectureScores };
