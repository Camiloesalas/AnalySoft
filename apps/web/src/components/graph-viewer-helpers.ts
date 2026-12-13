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
export function focusCyOnRoot(cy: any): void {
  if (!cy || cy.destroyed()) return;
  const leafNodes = cy.nodes('[!isParent]');
  if (leafNodes.length === 0) return;

  // Small graphs fit cleanly in full view
  if (leafNodes.length <= 18) {
    cy.fit(undefined, 60);
    return;
  }

  // On larger graphs, focus the starting root/entrypoint nodes (leftmost / topmost rank) at readable zoom
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sorted = leafNodes.toArray().sort((a: any, b: any) => {
    const pa = a.position();
    const pb = b.position();
    return pa.x - pb.x || pa.y - pb.y;
  });

  const anchorSlice = cy.collection(sorted.slice(0, Math.min(8, sorted.length)));
  cy.fit(anchorSlice, 90);
  const currentZoom = cy.zoom();
  if (currentZoom < 0.72) {
    cy.zoom({ level: 0.78, renderedPosition: { x: cy.width() * 0.25, y: cy.height() * 0.3 } });
    cy.center(cy.collection(sorted.slice(0, 3)));
  } else if (currentZoom > 1.15) {
    cy.zoom({ level: 1.0, renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } });
    cy.center(anchorSlice);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function zoomCyKeepingFocus(cy: any, factor: number, selectedNodeId: string | null): void {
  if (!cy || cy.destroyed()) return;
  const nextLevel = Math.max(0.06, Math.min(4, cy.zoom() * factor));
  const centerPos = { x: cy.width() / 2, y: cy.height() / 2 };

  cy.zoom({ level: nextLevel, renderedPosition: centerPos });

  if (factor < 1) {
    if (selectedNodeId) {
      const selected = cy.getElementById(selectedNodeId);
      if (selected.length > 0) {
        cy.center(selected);
        return;
      }
    }
    const eles = cy.elements();
    if (eles.length > 0) {
      cy.center(eles);
    }
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function keepCyInViewportOnZoomOut(cy: any): void {
  if (!cy || cy.destroyed()) return;
  const eles = cy.elements();
  if (eles.length === 0) return;

  const bb = eles.renderedBoundingBox();
  const w = cy.width();
  const h = cy.height();
  const mostlyOffScreen =
    bb.x2 < w * 0.18 || bb.x1 > w * 0.82 || bb.y2 < h * 0.18 || bb.y1 > h * 0.82;

  if (mostlyOffScreen) {
    cy.center(eles);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function runIfCyAlive(cy: any, fn: (instance: any) => void): void {
  if (cy && !cy.destroyed()) fn(cy);
}
