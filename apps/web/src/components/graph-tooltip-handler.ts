/**
 * graph-tooltip-handler.ts
 * Pure function to register Cytoscape tooltip events.
 * Extracted from GraphViewer.tsx to reduce its cyclomatic complexity.
 */

import { healthLabel } from './graph-layout';

const SAFE_HEX_COLOR = /^#[0-9a-fA-F]{3,8}$/;

function sanitizeColor(color: unknown): string {
  return typeof color === 'string' && SAFE_HEX_COLOR.test(color) ? color : '#94a3b8';
}

function createStatSpan(label: string, value: string | number, valueColor: string): HTMLSpanElement {
  const span = document.createElement('span');
  span.append(document.createTextNode(`${label}: `));
  const bold = document.createElement('b');
  bold.style.color = valueColor;
  bold.textContent = String(value);
  span.append(bold);
  return span;
}

export function renderTooltipContent(tooltipEl: HTMLDivElement, d: Record<string, any>): void {
  const tierLabel = healthLabel(d.health);
  const safeColor = sanitizeColor(d.color);

  const titleEl = document.createElement('div');
  titleEl.style.cssText = 'font-weight:700; color:#f1f5f9; margin-bottom:4px; font-size:12px;';
  titleEl.textContent = String(d.fullPath ?? '');

  const healthRow = document.createElement('div');
  healthRow.style.cssText = 'display:flex; gap:12px; margin-bottom:6px;';

  const healthScore = document.createElement('span');
  healthScore.style.cssText = `color:${safeColor}; font-weight:700; font-size:14px;`;
  healthScore.textContent = String(d.health ?? '');

  const healthTier = document.createElement('span');
  healthTier.style.cssText = `color:${safeColor}; font-size:11px; opacity:0.8;`;
  healthTier.textContent = tierLabel;

  healthRow.append(healthScore, healthTier);

  const statsGrid = document.createElement('div');
  statsGrid.style.cssText =
    'display:grid; grid-template-columns:1fr 1fr; gap:2px 12px; font-size:10px; color:#94a3b8;';
  statsGrid.append(
    createStatSpan('Rol', d.displayName ?? '', '#c7d2fe'),
    createStatSpan('LOC', d.loc ?? 0, '#e2e8f0'),
    createStatSpan('Fan-in (prod)', d.fanIn ?? 0, '#e2e8f0'),
    createStatSpan('Fan-out', d.fanOut ?? 0, '#e2e8f0'),
    createStatSpan('Max CC fn', d.complexity ?? 0, '#e2e8f0'),
  );

  if (d.inCycle) {
    const cycleSpan = document.createElement('span');
    cycleSpan.style.color = '#f87171';
    cycleSpan.textContent = `⚠️ Ciclo (${Number(d.cycleLength) || 0})`;
    statsGrid.append(cycleSpan);
  }

  tooltipEl.replaceChildren(titleEl, healthRow, statsGrid);
}

export function registerTooltipEvents(
  cy: any,
  tooltipEl: HTMLDivElement,
  containerEl: HTMLDivElement | null,
): void {
  cy.on('mouseover', 'node[!isParent]', (evt: any) => {
    const d = evt.target.data();
    renderTooltipContent(tooltipEl, d);

    const pos = evt.renderedPosition || evt.position;
    const rect = containerEl?.getBoundingClientRect();
    if (rect) {
      tooltipEl.style.left = `${pos.x + 16}px`;
      tooltipEl.style.top = `${pos.y - 10}px`;
    }
    tooltipEl.style.opacity = '1';
    tooltipEl.style.pointerEvents = 'none';
  });

  cy.on('mouseout', 'node[!isParent]', () => {
    tooltipEl.style.opacity = '0';
  });
}
