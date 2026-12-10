import type { GraphNode } from '@analysoft/types';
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

export function computeGroupedPresetPositions(visibleNodes: GraphNode[]): Map<string, NodePosition> {
  const positions = new Map<string, NodePosition>();

  const groups = new Map<string, GraphNode[]>();
  for (const n of visibleNodes) {
    const cat = getRoleMeta(n.frameworkRole).category;
    if (!groups.has(cat)) groups.set(cat, []);
    groups.get(cat)!.push(n);
  }

  const tierOrder: string[][] = [
    ['Controlador / API', 'Interfaz de Usuario'],
    ['Servicio Lógico', 'Seguridad / Middleware'],
    ['Base de Datos', 'Módulo / Estructura', 'General', 'Utilidades'],
  ];

  const NODE_SPACING_X = 140;
  const NODE_SPACING_Y = 110;
  const GROUP_PADDING_X = 60;
  const GROUP_PADDING_Y = 80;
  const GROUP_GAP_X = 80;
  const TIER_GAP_Y = 140;

  let currentY = 100;

  for (const tierCategories of tierOrder) {
    const activeCats = tierCategories.filter((cat) => groups.has(cat) && groups.get(cat)!.length > 0);
    if (activeCats.length === 0) continue;

    let tierMaxHeight = 0;
    let currentX = 100;

    for (const cat of activeCats) {
      const catNodes = groups.get(cat)!;
      const cols = Math.min(4, Math.ceil(Math.sqrt(catNodes.length * 1.5)));
      const rows = Math.ceil(catNodes.length / cols);

      const groupWidth = cols * NODE_SPACING_X + GROUP_PADDING_X;
      const groupHeight = rows * NODE_SPACING_Y + GROUP_PADDING_Y;

      catNodes.forEach((node, idx) => {
        const c = idx % cols;
        const r = Math.floor(idx / cols);
        const nodeX = currentX + GROUP_PADDING_X / 2 + c * NODE_SPACING_X + NODE_SPACING_X / 2;
        const nodeY = currentY + GROUP_PADDING_Y / 2 + r * NODE_SPACING_Y + NODE_SPACING_Y / 2;
        positions.set(node.id, { x: nodeX, y: nodeY });
      });

      if (groupHeight > tierMaxHeight) {
        tierMaxHeight = groupHeight;
      }

      currentX += groupWidth + GROUP_GAP_X;
    }

    currentY += tierMaxHeight + TIER_GAP_Y;
  }

  const remainingCats = Array.from(groups.keys()).filter(
    (cat) => !tierOrder.flat().includes(cat) && groups.get(cat)!.length > 0
  );

  if (remainingCats.length > 0) {
    let currentX = 100;
    for (const cat of remainingCats) {
      const catNodes = groups.get(cat)!;
      const cols = Math.min(4, Math.ceil(Math.sqrt(catNodes.length * 1.5)));

      const groupWidth = cols * NODE_SPACING_X + GROUP_PADDING_X;

      catNodes.forEach((node, idx) => {
        const c = idx % cols;
        const r = Math.floor(idx / cols);
        const nodeX = currentX + GROUP_PADDING_X / 2 + c * NODE_SPACING_X + NODE_SPACING_X / 2;
        const nodeY = currentY + GROUP_PADDING_Y / 2 + r * NODE_SPACING_Y + NODE_SPACING_Y / 2;
        positions.set(node.id, { x: nodeX, y: nodeY });
      });

      currentX += groupWidth + GROUP_GAP_X;
    }
  }

  return positions;
}
