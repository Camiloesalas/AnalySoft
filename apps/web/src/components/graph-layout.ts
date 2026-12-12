import type { GraphEdge, GraphNode } from '@analysoft/types';
import { getRoleMeta } from '@/lib/icons';

export interface NodePosition {
  x: number;
  y: number;
}

export function healthColor(score: number): string {
  if (score >= 80) return '#10b981';
  if (score >= 50) return '#f59e0b';
  return '#ef4444';
}

export function healthTier(score: number): string {
  if (score >= 80) return 'green';
  if (score >= 50) return 'yellow';
  return 'red';
}

export function healthLabel(score: number): string {
  if (score >= 80) return 'Sano';
  if (score >= 50) return 'Riesgo';
  return 'Crítico';
}

const SWIMLANE_ORDER: readonly string[] = [
  'Interfaz de Usuario',
  'TUI / UI',
  'CLI / Entrypoint',
  'Controlador / API',
  'Seguridad / Middleware',
  'Hooks / Plugins',
  'Servicio Lógico',
  'Core / Lib',
  'Módulo / Estructura',
  'Base de Datos',
  'Infraestructura',
  'Utilidades',
  'General',
];

function buildNeighborMap(edges: readonly GraphEdge[]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  const add = (a: string, b: string) => {
    const list = map.get(a);
    if (list) list.push(b);
    else map.set(a, [b]);
  };
  for (const e of edges) {
    if (e.source === e.target) continue;
    add(e.source, e.target);
    add(e.target, e.source);
  }
  return map;
}

/**
 * Arranges nodes into clean left-to-right architectural swimlanes (columns by category)
 * with generous card spacing and barycenter ordering so connected nodes sit across from each other.
 */
export function computeGroupedPresetPositions(
  visibleNodes: GraphNode[],
  edges: readonly GraphEdge[] = [],
): Map<string, NodePosition> {
  const positions = new Map<string, NodePosition>();
  if (visibleNodes.length === 0) return positions;

  const groups = new Map<string, GraphNode[]>();
  for (const n of visibleNodes) {
    const cat = getRoleMeta(n.frameworkRole).category;
    const list = groups.get(cat);
    if (list) list.push(n);
    else groups.set(cat, [n]);
  }

  const orderedCats = [
    ...SWIMLANE_ORDER.filter((cat) => (groups.get(cat)?.length ?? 0) > 0),
    ...Array.from(groups.keys()).filter(
      (cat) => !SWIMLANE_ORDER.includes(cat) && (groups.get(cat)?.length ?? 0) > 0,
    ),
  ];

  // Initial sort inside each lane by connectivity descending, then path
  const lanes: GraphNode[][] = orderedCats.map((cat) =>
    [...groups.get(cat)!].sort(
      (a, b) =>
        (b.metrics.fanIn + b.metrics.fanOut) - (a.metrics.fanIn + a.metrics.fanOut) ||
        a.id.localeCompare(b.id),
    ),
  );

  // Two barycenter sweeps between adjacent swimlanes to align connected cards horizontally
  if (edges.length > 0 && lanes.length > 1) {
    const neighbors = buildNeighborMap(edges);
    const alignLane = (targetIdx: number, refIdx: number) => {
      const refPos = new Map<string, number>();
      const refLane = lanes[refIdx];
      const refMax = Math.max(1, refLane.length - 1);
      refLane.forEach((n, idx) => refPos.set(n.id, idx / refMax));

      const targetLane = lanes[targetIdx];
      const targetMax = Math.max(1, targetLane.length - 1);
      const scored = targetLane.map((n, idx) => {
        let sum = 0;
        let count = 0;
        for (const nb of neighbors.get(n.id) ?? []) {
          const p = refPos.get(nb);
          if (p !== undefined) {
            sum += p;
            count++;
          }
        }
        return { node: n, score: count > 0 ? sum / count : idx / targetMax, idx };
      });
      scored.sort((a, b) => a.score - b.score || a.idx - b.idx);
      lanes[targetIdx] = scored.map((s) => s.node);
    };

    for (let pass = 0; pass < 2; pass++) {
      for (let i = 1; i < lanes.length; i++) alignLane(i, i - 1);
      for (let i = lanes.length - 2; i >= 0; i--) alignLane(i, i + 1);
    }
  }

  const CARD_STEP_X = 225;
  const CARD_STEP_Y = 88;
  const LANE_GAP_X = 120;
  const MAX_ROWS_PER_SUBCOL = 10;

  let cursorX = 0;
  for (const laneNodes of lanes) {
    const subCols = Math.max(1, Math.ceil(laneNodes.length / MAX_ROWS_PER_SUBCOL));
    for (let sub = 0; sub < subCols; sub++) {
      const slice = laneNodes.slice(sub * MAX_ROWS_PER_SUBCOL, (sub + 1) * MAX_ROWS_PER_SUBCOL);
      const colHeight = (slice.length - 1) * CARD_STEP_Y;
      slice.forEach((node, rowIdx) => {
        positions.set(node.id, {
          x: cursorX + sub * CARD_STEP_X,
          y: -colHeight / 2 + rowIdx * CARD_STEP_Y,
        });
      });
    }
    cursorX += (subCols - 1) * CARD_STEP_X + CARD_STEP_X + LANE_GAP_X;
  }

  return positions;
}
