import { DirectedGraph } from 'graphology';
import { stronglyConnectedComponents } from 'graphology-components';
import type { GraphNode, GraphEdge } from '@analysoft/types';

export function detectGraphCycles(nodes: GraphNode[], edges: GraphEdge[]): void {
  const graph = new DirectedGraph();

  for (const node of nodes) {
    if (!graph.hasNode(node.id)) graph.addNode(node.id);
  }

  for (const edge of edges) {
    // Type-only imports are erased at compile time and cannot form runtime circular dependencies
    if (edge.type === 'type-import') continue;
    if (
      edge.source !== edge.target &&
      graph.hasNode(edge.source) &&
      graph.hasNode(edge.target) &&
      !graph.hasEdge(edge.source, edge.target)
    ) {
      graph.addEdge(edge.source, edge.target);
    }
  }

  const components = stronglyConnectedComponents(graph);
  const componentByNode = new Map<string, string[]>();

  for (const component of components) {
    for (const nodeId of component) {
      componentByNode.set(nodeId, component);
    }
  }

  for (const node of nodes) {
    node.metrics.cycleLength = componentByNode.get(node.id)?.length ?? 1;
  }

  for (const edge of edges) {
    if (edge.type === 'type-import') {
      edge.isCircular = false;
      continue;
    }
    const sourceSCC = componentByNode.get(edge.source);
    edge.isCircular = Boolean(
      sourceSCC && sourceSCC === componentByNode.get(edge.target) && sourceSCC.length > 1,
    );
  }
}
