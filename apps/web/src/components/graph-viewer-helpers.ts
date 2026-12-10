// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function highlightCyNeighbors(cy: any, nodeId: string | null): void {
  if (!cy || cy.destroyed()) return;
  cy.elements().removeClass('faded highlighted neighbor-edge');
  if (!nodeId) return;
  const node = cy.getElementById(nodeId);
  if (node.length === 0) return;
  cy.elements().addClass('faded');
  node.removeClass('faded').addClass('highlighted');
  node.neighborhood().nodes().removeClass('faded');
  node.connectedEdges().removeClass('faded').addClass('neighbor-edge');
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function centerCyOnNode(cy: any, nodeId: string | null): void {
  if (!cy || cy.destroyed() || !nodeId) return;
  const node = cy.getElementById(nodeId);
  if (node.length === 0) return;
  cy.animate(
    { center: { eles: node }, zoom: Math.min(cy.zoom(), 1.5) },
    { duration: 400, easing: 'ease-in-out-cubic' },
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function runIfCyAlive(cy: any, fn: (instance: any) => void): void {
  if (cy && !cy.destroyed()) fn(cy);
}

