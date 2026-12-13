import type { StylesheetStyle } from 'cytoscape';
import { healthColor } from './graph-layout';

export interface GraphStyleOptions {
  /** Subtle background lines in dense graphs so only hovered/selected paths pop */
  cleanEdges: boolean;
  /** Direction of orthogonal taxi routing */
  taxiDirection: 'rightward' | 'downward';
  /** Disables expensive taxi routing and CSS transitions on large graphs (>120 nodes / >350 edges) */
  isLargeGraph?: boolean;
}

interface CyElementLike {
  data: (key: string) => unknown;
}

export function getCytoscapeStylesheet(
  options: GraphStyleOptions = { cleanEdges: false, taxiDirection: 'rightward', isLargeGraph: false },
): StylesheetStyle[] {
  const isLarge = Boolean(options.isLargeGraph);
  const baseEdgeOpacity = options.cleanEdges ? (isLarge ? 0.08 : 0.14) : (isLarge ? 0.24 : 0.36);
  const baseEdgeWidth = options.cleanEdges ? 1.1 : 1.5;
  const transitionMs = isLarge ? 0 : 180;

  return [
    {
      selector: 'node',
      style: {
        label: 'data(label)',
        shape: 'round-rectangle',
        'background-color': '#0b1222',
        'border-color': ((ele: CyElementLike) => healthColor(Number(ele.data('health')) || 0)) as unknown as string,
        'border-width': 2,
        'border-opacity': 0.92,
        color: '#f1f5f9',
        'font-size': '11px',
        'font-family': '"Inter", "Segoe UI", system-ui, -apple-system, sans-serif',
        'font-weight': 600,
        'text-valign': 'center',
        'text-halign': 'center',
        'text-margin-x': 12,
        'text-max-width': '132px',
        'text-wrap': 'wrap',
        'line-height': 1.25,
        'min-zoomed-font-size': 7,
        width: 178,
        height: 52,
        ...(transitionMs > 0
          ? {
              'transition-property': 'background-color, border-color, opacity, border-width',
              'transition-duration': transitionMs,
            }
          : {}),
      },
    },
    {
      selector: 'node[icon]',
      style: {
        'background-image': 'data(icon)',
        'background-fit': 'none',
        'background-clip': 'none',
        'background-width': '22px',
        'background-height': '22px',
        'background-position-x': '12px',
        'background-position-y': '50%',
      },
    },
    {
      selector: 'node:parent',
      style: {
        'background-color': 'rgba(15, 23, 42, 0.42)',
        'background-image': 'none',
        'border-width': 1.5,
        'border-color': 'rgba(99, 102, 241, 0.38)',
        'border-style': 'dashed',
        label: 'data(label)',
        color: '#a5b4fc',
        'font-size': '12px',
        'font-family': '"Inter", "Segoe UI", system-ui, -apple-system, sans-serif',
        'font-weight': 700,
        'text-valign': 'top',
        'text-halign': 'center',
        'text-margin-y': -10,
        'text-margin-x': 0,
        'text-outline-width': 2,
        'text-outline-color': '#030712',
        'text-outline-opacity': 1,
        'min-zoomed-font-size': 7,
        padding: '22px',
        shape: 'round-rectangle',
      },
    },
    {
      selector: 'node.highlighted',
      style: {
        'background-color': '#1e1b4b',
        'border-width': 3.5,
        'border-color': '#c084fc',
        'border-opacity': 1,
        'z-index': 999,
      },
    },
    {
      selector: 'node.neighbor-upstream',
      style: {
        'border-color': '#f59e0b',
        'border-width': 2.5,
        'z-index': 500,
      },
    },
    {
      selector: 'node.neighbor-downstream',
      style: {
        'border-color': '#06b6d4',
        'border-width': 2.5,
        'z-index': 500,
      },
    },
    {
      selector: 'node.faded',
      style: {
        opacity: 0.16,
      },
    },
    {
      selector: 'edge',
      style: {
        width: ((ele: CyElementLike) => (ele.data('isCircular') ? 2.4 : baseEdgeWidth)) as unknown as number,
        'line-color': ((ele: CyElementLike) =>
          ele.data('isCircular') ? '#ef4444' : '#6366f1') as unknown as string,
        'target-arrow-color': ((ele: CyElementLike) =>
          ele.data('isCircular') ? '#ef4444' : '#818cf8') as unknown as string,
        opacity: ((ele: CyElementLike) =>
          ele.data('isCircular') ? 0.8 : baseEdgeOpacity) as unknown as number,
        'target-arrow-shape': 'triangle',
        'curve-style': isLarge ? 'straight' : 'taxi',
        ...(isLarge
          ? {}
          : {
              'taxi-direction': options.taxiDirection,
              'taxi-turn': '24px',
              'taxi-turn-min-distance': '14px',
            }),
        'arrow-scale': 0.85,
        'line-dash-pattern': ((ele: CyElementLike) =>
          ele.data('isCircular') ? [6, 3] : []) as unknown as number[],
        ...(transitionMs > 0
          ? {
              'transition-property': 'line-color, width, opacity',
              'transition-duration': transitionMs,
            }
          : {}),
      },
    },
    {
      selector: 'edge.incoming-edge',
      style: {
        width: 2.6,
        'line-color': '#f59e0b',
        'target-arrow-color': '#f59e0b',
        opacity: 0.95,
        'z-index': 997,
      },
    },
    {
      selector: 'edge.outgoing-edge',
      style: {
        width: 2.6,
        'line-color': '#06b6d4',
        'target-arrow-color': '#06b6d4',
        opacity: 0.95,
        'z-index': 998,
      },
    },
    {
      selector: 'edge.neighbor-edge',
      style: {
        width: 2.6,
        'line-color': '#c084fc',
        'target-arrow-color': '#c084fc',
        opacity: 0.95,
        'z-index': 998,
      },
    },
    {
      selector: 'edge.faded',
      style: {
        opacity: 0.05,
      },
    },
  ];
}
