import { healthColor } from './graph-layout';

export function getCytoscapeStylesheet(): any[] {
  return [
    {
      selector: 'node',
      style: {
        'label': 'data(label)',
        'shape': 'round-rectangle',
        'background-color': '#090d16',
        'border-color': (ele: any) => healthColor(ele.data('health')),
        'border-width': 3,
        'border-opacity': 0.9,
        'color': '#e2e8f0',
        'font-size': '11px',
        'font-family': '"Inter", "Segoe UI", system-ui, -apple-system, sans-serif',
        'font-weight': 700,
        'font-style': 'normal',
        'text-valign': 'bottom',
        'text-halign': 'center',
        'text-margin-y': 7,
        'text-max-width': '130px',
        'text-wrap': 'wrap',
        'text-background-opacity': 0,
        'text-outline-width': 2,
        'text-outline-color': '#0a0f1e',
        'text-outline-opacity': 1,
        'min-zoomed-font-size': 7,
        'width': 48,
        'height': 48,
        'transition-property': 'background-color, border-color, width, height, opacity, border-width',
        'transition-duration': '0.2s',
      } as any,
    },
    {
      // Only leaf nodes that actually have icon data get background-image
      selector: 'node[icon]',
      style: {
        'background-image': 'data(icon)',
        'background-fit': 'contain',
        'background-clip': 'none',
        'background-width': '58%',
        'background-height': '58%',
      } as any,
    },
    {
      selector: 'node:parent',
      style: {
        'background-color': 'rgba(15, 23, 42, 0.65)',
        'background-image': 'none',
        'border-width': 2,
        'border-color': 'rgba(99, 102, 241, 0.45)',
        'border-style': 'dashed',
        'label': 'data(label)',
        'color': '#818cf8',
        'font-size': '13px',
        'font-family': '"Inter", "Segoe UI", system-ui, -apple-system, sans-serif',
        'font-weight': 800,
        'font-style': 'normal',
        'text-valign': 'top',
        'text-margin-y': -10,
        'text-outline-width': 2,
        'text-outline-color': '#0a0f1e',
        'text-outline-opacity': 1,
        'min-zoomed-font-size': 7,
        'padding': '24px',
        'shape': 'round-rectangle',
      } as any,
    },
    {
      selector: 'node.highlighted',
      style: {
        'border-width': 5,
        'border-color': '#a855f7',
        'border-opacity': 1,
        'width': 56,
        'height': 56,
        'z-index': 999,
      } as any,
    },
    {
      selector: 'node.faded',
      style: {
        'opacity': 0.2,
      } as any,
    },
    {
      selector: 'edge',
      style: {
        'width': (ele: any) => (ele.data('isCircular') ? 3 : 1.8),
        'line-color': (ele: any) => (ele.data('isCircular') ? '#ef4444' : 'rgba(99, 102, 241, 0.45)'),
        'target-arrow-color': (ele: any) => (ele.data('isCircular') ? '#ef4444' : 'rgba(99, 102, 241, 0.65)'),
        'target-arrow-shape': 'triangle',
        'curve-style': 'bezier',
        'arrow-scale': 0.85,
        'line-dash-pattern': (ele: any) => (ele.data('isCircular') ? [6, 3] : []),
        'transition-property': 'line-color, width, opacity',
        'transition-duration': '0.2s',
      } as any,
    },
    {
      selector: 'edge.neighbor-edge',
      style: {
        'width': 3,
        'line-color': '#c084fc',
        'target-arrow-color': '#c084fc',
        'z-index': 998,
        'opacity': 1,
      } as any,
    },
    {
      selector: 'edge.faded',
      style: {
        'opacity': 0.1,
      } as any,
    },
  ];
}
