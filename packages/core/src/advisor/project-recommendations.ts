import type { GraphNode, ProjectGraph, ScoringWeights } from '@analysoft/types';
import { calculateOverallHealthScore } from '../health-scorer';
import type { ProjectRecommendation } from './advisor-types';
import { isLayerInversion } from './blast-radius';
import { computePenaltyBreakdown } from './penalty-breakdown';

export function estimateScoreGain(
  nodes: GraphNode[],
  targetIds: Set<string>,
  targetScore = 88,
): number {
  const before = calculateOverallHealthScore(nodes);
  const simulated = nodes.map((n) =>
    targetIds.has(n.id) ? { ...n, healthScore: Math.max(n.healthScore, targetScore) } : n,
  );
  return Math.max(1, calculateOverallHealthScore(simulated) - before);
}

export function buildCycleRecommendation(nodes: GraphNode[]): ProjectRecommendation | null {
  const circular = nodes.filter((n) => n.metrics.cycleLength > 1);
  if (circular.length === 0) return null;
  const ids = circular.map((n) => n.id);
  return {
    id: 'break-cycles',
    priority: 'critical',
    title: `Romper ${circular.length} archivo(s) en dependencias circulares`,
    why: 'Los ciclos bloquean el despliegue/testing aislado y restan entre -15 y -35 pts por archivo.',
    action: 'Extrae tipos, interfaces o helpers compartidos a un módulo neutro que ninguno reimporte.',
    estimatedHealthGain: estimateScoreGain(nodes, new Set(ids), 85),
    targetNodeIds: ids.slice(0, 5),
  };
}

export function buildGodObjectRecommendation(nodes: GraphNode[]): ProjectRecommendation | null {
  const gods = nodes.filter((n) => n.loc > 300 && n.metrics.fanIn > 10);
  if (gods.length === 0) return null;
  const ids = gods.map((n) => n.id);
  return {
    id: 'split-god-objects',
    priority: 'critical',
    title: `Dividir ${gods.length} God Object(s) (>300 LOC y >10 dependientes)`,
    why: 'Concentran demasiada lógica y demasiado acoplamiento entrante; cada cambio arriesga romper media app.',
    action: 'Divide cada archivo por responsabilidad en submódulos < 250 LOC con contratos pequeños.',
    estimatedHealthGain: estimateScoreGain(nodes, new Set(ids), 85),
    targetNodeIds: ids.slice(0, 5),
  };
}

export function buildComplexityRecommendation(
  nodes: GraphNode[],
  weights: ScoringWeights,
): ProjectRecommendation | null {
  const complex = nodes
    .filter((n) => n.healthScore < 80 && n.metrics.cyclomaticComplexity > 13)
    .sort((a, b) => b.metrics.cyclomaticComplexity - a.metrics.cyclomaticComplexity);
  if (complex.length === 0) return null;
  const worst = complex[0];
  const penalties = computePenaltyBreakdown(worst, weights);
  const ccLost = penalties.find((p) => p.factor === 'complexity')?.pointsLost ?? 20;
  return {
    id: 'reduce-complexity',
    priority: worst.healthScore < 50 ? 'critical' : 'high',
    title: `Reducir complejidad ciclomática en ${complex.length} archivo(s)`,
    why: `Archivos como "${worst.id}" (CC=${worst.metrics.cyclomaticComplexity}) pierden hasta -${ccLost} pts por exceso de ramas lógicas.`,
    action: 'Usa retornos tempranos, tablas de despacho (maps) y extrae funciones puras (< 50 líneas) hasta bajar CC <= 13.',
    estimatedHealthGain: estimateScoreGain(nodes, new Set(complex.map((n) => n.id)), 88),
    targetNodeIds: complex.slice(0, 5).map((n) => n.id),
  };
}

export function buildLayerInversionRecommendation(graph: ProjectGraph): ProjectRecommendation | null {
  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
  const invertedIds = new Set<string>();
  for (const edge of graph.edges) {
    const src = nodeMap.get(edge.source);
    const tgt = nodeMap.get(edge.target);
    if (src && tgt && isLayerInversion(src.layer, tgt.layer)) {
      invertedIds.add(src.id);
    }
  }
  if (invertedIds.size === 0) return null;
  return {
    id: 'fix-layer-inversions',
    priority: 'medium',
    title: `Corregir ${invertedIds.size} inversión(es) de capa desde Domain`,
    why: 'El dominio está importando directamente infraestructura o presentación, acoplando reglas de negocio a frameworks.',
    action: 'Invierte la dependencia declarando un puerto/interfaz en domain e implementándolo en infrastructure.',
    estimatedHealthGain: 2,
    targetNodeIds: Array.from(invertedIds).slice(0, 5),
  };
}

