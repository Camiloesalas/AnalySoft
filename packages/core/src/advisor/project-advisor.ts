import type { GraphNode, ProjectGraph, ScoringWeights } from '@analysoft/types';
import { DEFAULT_WEIGHTS } from '../weights';
import type { ProjectDiagnosis, ProjectRecommendation, TopOffender } from './advisor-types';
import { computePenaltyBreakdown, resolveVerdict } from './penalty-breakdown';
import {
  buildComplexityRecommendation,
  buildCycleRecommendation,
  buildGodObjectRecommendation,
  buildLayerInversionRecommendation,
  estimateScoreGain,
} from './project-recommendations';

function buildPolishRecommendation(nodes: GraphNode[]): ProjectRecommendation {
  const candidates = [...nodes]
    .sort((a, b) => a.healthScore - b.healthScore)
    .slice(0, 4);
  return {
    id: 'maintain-excellence',
    priority: 'low',
    title: 'Blindar los módulos con mayor margen de mejora',
    why: 'Tu proyecto no presenta bloqueos críticos; optimizar los archivos más densos puede llevarlo sobre 95/100.',
    action: 'Simplifica condicionales en los archivos listados y protege los módulos con mayor fan-in con tests unitarios.',
    estimatedHealthGain: estimateScoreGain(nodes, new Set(candidates.map((n) => n.id)), 95),
    targetNodeIds: candidates.map((n) => n.id),
  };
}

function buildProjectSummary(
  overall: number,
  verdictLabel: 'Sano' | 'Riesgoso' | 'Crítico',
  redCount: number,
  yellowCount: number,
  cycleCount: number,
): string {
  if (verdictLabel === 'Sano') {
    const extra =
      yellowCount > 0 || cycleCount > 0
        ? ` Aún puedes pulir ${yellowCount} archivo(s) riesgosos y ${cycleCount} en ciclo.`
        : ' Mantiene baja complejidad, arquitectura limpia y cero ciclos circulares.';
    return `Proyecto Sano (${overall}/100).${extra}`;
  }
  if (verdictLabel === 'Crítico') {
    return `Proyecto Crítico (${overall}/100): acumula ${redCount} archivo(s) críticos, ${yellowCount} riesgosos y ${cycleCount} en ciclos. Prioriza las correcciones críticas antes de agregar features.`;
  }
  return `Proyecto Riesgoso (${overall}/100): tiene ${yellowCount} archivo(s) en riesgo y ${redCount} críticos (${cycleCount} en ciclos). Refactorizar los top ofensores subirá la salud por encima de 80.`;
}

function buildTopOffenders(nodes: GraphNode[], weights: ScoringWeights): TopOffender[] {
  return [...nodes]
    .filter((n) => n.healthScore < 85)
    .sort((a, b) => a.healthScore - b.healthScore || b.loc - a.loc)
    .slice(0, 5)
    .map((node) => {
      const top = computePenaltyBreakdown(node, weights)[0];
      return {
        nodeId: node.id,
        healthScore: node.healthScore,
        loc: node.loc,
        topReason: top
          ? `${top.label} (-${top.pointsLost} pts)`
          : `Max Fn CC=${node.metrics.maxFunctionCC ?? node.metrics.cyclomaticComplexity}`,
      };
    });
}

/**
 * Generates a full project-level health diagnosis explaining why the project
 * is healthy/risky/critical and prioritizing concrete refactoring steps.
 */
export function diagnoseProject(
  graph: ProjectGraph,
  weights: ScoringWeights = DEFAULT_WEIGHTS,
): ProjectDiagnosis {
  const { nodes, meta } = graph;
  const overall = meta.overallHealthScore;
  const { verdict, verdictLabel } = resolveVerdict(overall);
  const redCount = nodes.filter((n) => n.healthScore < 50).length;
  const yellowCount = nodes.filter((n) => n.healthScore >= 50 && n.healthScore < 80).length;
  const cycleCount = nodes.filter((n) => n.metrics.cycleLength > 1).length;

  const recs: ProjectRecommendation[] = [
    buildCycleRecommendation(nodes),
    buildGodObjectRecommendation(nodes),
    buildComplexityRecommendation(nodes, weights),
    buildLayerInversionRecommendation(graph),
  ].filter((r): r is ProjectRecommendation => r !== null);

  if (recs.length === 0 && nodes.length > 0) {
    recs.push(buildPolishRecommendation(nodes));
  }

  return {
    overallScore: overall,
    verdict,
    verdictLabel,
    summary: buildProjectSummary(overall, verdictLabel, redCount, yellowCount, cycleCount),
    topOffenders: buildTopOffenders(nodes, weights),
    recommendations: recs,
  };
}
