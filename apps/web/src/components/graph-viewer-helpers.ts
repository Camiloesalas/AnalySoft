const HIGHLIGHT_CLASSES =
  'faded highlighted neighbor-edge incoming-edge outgoing-edge neighbor-upstream neighbor-downstream';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function highlightCyNeighbors(cy: any, nodeId: string | null): void {
  if (!cy || cy.destroyed()) return;
  cy.elements().removeClass(HIGHLIGHT_CLASSES);
  if (!nodeId) return;

  const node = cy.getElementById(nodeId);
  if (node.length === 0) return;

  cy.elements().addClass('faded');
  node.removeClass('faded').addClass('highlighted');
  node.ancestors().removeClass('faded');

  const incomers = node.incomers();
  incomers.nodes().removeClass('faded').addClass('neighbor-upstream');
  incomers.nodes().ancestors().removeClass('faded');
  incomers.edges().removeClass('faded').addClass('incoming-edge');

  const outgoers = node.outgoers();
  outgoers.nodes().removeClass('faded').addClass('neighbor-downstream');
  outgoers.nodes().ancestors().removeClass('faded');
  outgoers.edges().removeClass('faded').addClass('outgoing-edge');
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function centerCyOnNode(cy: any, nodeId: string | null): void {
  if (!cy || cy.destroyed() || !nodeId) return;
  const node = cy.getElementById(nodeId);
  if (node.length === 0) return;
  const targetZoom = Math.max(0.72, Math.min(cy.zoom(), 1.35));
  cy.animate(
    { center: { eles: node }, zoom: targetZoom },
    { duration: 360, easing: 'ease-out-cubic' },
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function runIfCyAlive(cy: any, fn: (instance: any) => void): void {
  if (cy && !cy.destroyed()) fn(cy);
}
