import type { GraphNode, GraphEdge } from '@analysoft/types';
import { DirectedGraph } from 'graphology';
import { stronglyConnectedComponents } from 'graphology-components';

function buildDirectedGraph(nodes: GraphNode[], edges: GraphEdge[]): DirectedGraph {
  const graph = new DirectedGraph();
  for (const node of nodes) {
    if (!graph.hasNode(node.id)) graph.addNode(node.id);
  }
  for (const edge of edges) {
    if (
      graph.hasNode(edge.source) &&
      graph.hasNode(edge.target) &&
      !graph.hasEdge(edge.source, edge.target)
    ) {
      graph.addEdge(edge.source, edge.target);
    }
  }
  return graph;
}

function buildCycleSizeMap(components: string[][]): Map<string, number> {
  const map = new Map<string, number>();
  for (const comp of components) {
    for (const nodeId of comp) map.set(nodeId, comp.length);
  }
  return map;
}

export function detectCycles(nodes: GraphNode[], edges: GraphEdge[]): void {
  const graph = buildDirectedGraph(nodes, edges);
  const components = stronglyConnectedComponents(graph);
  const cycleSizeMap = buildCycleSizeMap(components);

  for (const node of nodes) {
    node.metrics.cycleLength = cycleSizeMap.get(node.id) ?? 1;
  }

  const componentByNode = new Map<string, string[]>();
  for (const comp of components) {
    for (const id of comp) componentByNode.set(id, comp);
  }

  for (const edge of edges) {
    const srcComp = componentByNode.get(edge.source);
    edge.isCircular = Boolean(
      srcComp && srcComp === componentByNode.get(edge.target) && srcComp.length > 1,
    );
  }
}

