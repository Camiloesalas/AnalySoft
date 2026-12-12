import type { ArchitectureLayer, GraphNode, ProjectGraph } from '@analysoft/types';
import { detectArchitecture } from '../architecture-detector';
import { calculateOverallHealthScore } from '../health-scorer';
import {
  extractFeatureDirectory,
  extractProcessSlug,
  formatProcessName,
} from './process-naming';
import type { DiscoverProcessesOptions, ProjectProcess } from './process-types';

const ENTRY_ROLES = new Set([
  'controller',
  'api-route',
  'page',
  'screen',
  'cli',
  'tui',
  'gateway',
  'navigation',
]);

const ENTRY_PATH_RE =
  /(?:^|\/)(?:[^/]+\.(?:controller|route|router|handler|endpoint|page|screen|command|use-?case)|route|page|controller|handler)\.[^/]+$/i;

function isProcessEntrypoint(node: GraphNode): boolean {
  if (node.frameworkRole && ENTRY_ROLES.has(node.frameworkRole)) return true;
  return ENTRY_PATH_RE.test(node.id);
}

function buildOutgoingAdjacency(graph: ProjectGraph): Map<string, string[]> {
  const outgoing = new Map<string, string[]>();
  for (const edge of graph.edges) {
    if (edge.source === edge.target) continue;
    const list = outgoing.get(edge.source);
    if (list) list.push(edge.target);
    else outgoing.set(edge.source, [edge.target]);
  }
  return outgoing;
}

function collectSeedGroups(graph: ProjectGraph): Map<string, GraphNode[]> {
  const groups = new Map<string, GraphNode[]>();
  const addToGroup = (slug: string, node: GraphNode) => {
    const list = groups.get(slug);
    if (list) list.push(node);
    else groups.set(slug, [node]);
  };

  // Pass 1: True application entrypoints (controllers, API routes, pages, screens, CLI commands)
  const entryNodes = graph.nodes.filter(isProcessEntrypoint);
  for (const node of entryNodes) {
    const slug = extractProcessSlug(node.id);
    if (slug) addToGroup(slug, node);
  }

  // Pass 2: If fewer than 2 entry-based processes were found (e.g. service-only backend or library),
  // discover distinct feature modules from services/engines/feature folders
  if (groups.size < 2) {
    for (const node of graph.nodes) {
      if (node.frameworkRole === 'service' || node.frameworkRole === 'plugin' || node.frameworkRole === 'parser') {
        const slug = extractProcessSlug(node.id);
        if (slug) addToGroup(slug, node);
      }
    }
  }

  if (groups.size < 2) {
    for (const node of graph.nodes) {
      const slug = extractProcessSlug(node.id);
      if (slug) addToGroup(slug, node);
    }
  }

  return groups;
}

const SHARED_SUPPORT_ROLES = new Set([
  'dto',
  'guard',
  'strategy',
  'pipe',
  'interceptor',
  'filter',
  'middleware',
]);

function traceProcessNodeIds(
  slug: string,
  seeds: GraphNode[],
  graph: ProjectGraph,
  outgoing: Map<string, string[]>,
  maxDepth: number,
): string[] {
  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
  const included = new Set<string>();
  const queue: Array<{ id: string; depth: number }> = [];

  // 1. Seed entrypoints + strictly scoped same-feature siblings (never cross-contaminating other processes or DI modules)
  const featureDirs = new Set<string>();
  for (const seed of seeds) {
    included.add(seed.id);
    queue.push({ id: seed.id, depth: 0 });
    const fDir = extractFeatureDirectory(seed.id);
    if (fDir) featureDirs.add(fDir);
  }

  if (featureDirs.size > 0) {
    for (const node of graph.nodes) {
      if (included.has(node.id)) continue;
      const nodeDir = extractFeatureDirectory(node.id);
      if (!nodeDir || !featureDirs.has(nodeDir)) continue;

      // Never pull wiring modules/barrels or other process entrypoints via folder proximity
      if (node.frameworkRole === 'module' || node.frameworkRole === 'bootstrap') continue;
      if (isProcessEntrypoint(node)) continue;

      const nodeSlug = extractProcessSlug(node.id);
      const dirSlug = nodeDir.split('/').pop()?.toLowerCase() ?? '';
      const isSameProcessSibling = nodeSlug === slug;
      const isSharedDirSupport =
        nodeSlug === dirSlug && node.frameworkRole !== null && SHARED_SUPPORT_ROLES.has(node.frameworkRole);

      if (!isSameProcessSibling && !isSharedDirSupport) continue;

      included.add(node.id);
      queue.push({ id: node.id, depth: 0 });
    }
  }

  // 2. Downstream BFS from entrypoints to capture services, repositories, entities, and helpers
  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.depth >= maxDepth) continue;
    for (const nextId of outgoing.get(current.id) ?? []) {
      if (included.has(nextId)) continue;
      const nextNode = nodeMap.get(nextId);
      if (!nextNode) continue;
      // Do not jump into an unrelated process's entrypoint
      if (isProcessEntrypoint(nextNode) && extractProcessSlug(nextNode.id) !== slug) continue;
      included.add(nextId);
      queue.push({ id: nextId, depth: current.depth + 1 });
    }
  }

  return [...included].sort((a, b) => a.localeCompare(b));
}

/**
 * Automatically discovers functional processes/flows in any scanned project
 * (e.g. Login, Registro, Postulación, Binary Audit, Analyze) along with the exact
 * subgraph of files participating in each process.
 */
export function discoverProjectProcesses(
  graph: ProjectGraph,
  options: DiscoverProcessesOptions = {},
): ProjectProcess[] {
  if (graph.nodes.length === 0) return [];

  const maxProcesses = options.maxProcesses ?? 24;
  const maxDepth = options.maxDepth ?? 6;
  const outgoing = buildOutgoingAdjacency(graph);
  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
  const seedGroups = collectSeedGroups(graph);

  const rawProcesses: Omit<ProjectProcess, 'index'>[] = [];
  const seenSignatures = new Set<string>();

  for (const [slug, seeds] of seedGroups.entries()) {
    const nodeIds = traceProcessNodeIds(slug, seeds, graph, outgoing, maxDepth);
    if (nodeIds.length === 0) continue;

    // Skip trivial 1-file processes when the project has richer multi-file flows unless project is tiny
    const signature = nodeIds.join('|');
    if (seenSignatures.has(signature)) continue;
    seenSignatures.add(signature);

    const nodeSet = new Set(nodeIds);
    const processNodes = nodeIds.map((id) => nodeMap.get(id)!).filter(Boolean);
    const processEdges = graph.edges.filter((e) => nodeSet.has(e.source) && nodeSet.has(e.target));
    const layers = [
      ...new Set(
        processNodes
          .map((n) => n.layer)
          .filter((l): l is Exclude<ArchitectureLayer, null> => l !== null),
      ),
    ];

    rawProcesses.push({
      id: slug,
      name: formatProcessName(slug),
      entryNodeIds: seeds.map((s) => s.id),
      nodeIds,
      fileCount: processNodes.length,
      edgeCount: processEdges.length,
      healthScore: calculateOverallHealthScore(processNodes),
      hasCycles: processEdges.some((e) => e.isCircular),
      layers,
    });
  }

  // Prefer processes with multiple connected files first, then larger processes, then alphabetical
  rawProcesses.sort((a, b) => {
    const aConnected = a.edgeCount > 0 ? 1 : 0;
    const bConnected = b.edgeCount > 0 ? 1 : 0;
    if (bConnected !== aConnected) return bConnected - aConnected;
    if (b.fileCount !== a.fileCount) return b.fileCount - a.fileCount;
    return a.name.localeCompare(b.name);
  });

  // Drop isolated single-file leftovers when we already have >= 3 real multi-file processes
  const multiFileCount = rawProcesses.filter((p) => p.fileCount >= 2).length;
  const filtered =
    multiFileCount >= 3 ? rawProcesses.filter((p) => p.fileCount >= 2) : rawProcesses;

  return filtered.slice(0, maxProcesses).map((proc, idx) => ({
    ...proc,
    index: idx + 1,
  }));
}

/**
 * Produces an immutable sliced ProjectGraph containing ONLY the nodes, edges,
 * file tree entries, health score, and architecture metrics of the selected process.
 */
export function sliceGraphForProcess(
  graph: ProjectGraph,
  process: ProjectProcess,
): ProjectGraph {
  const allowed = new Set(process.nodeIds);
  const nodes = graph.nodes.filter((n) => allowed.has(n.id));
  const edges = graph.edges.filter((e) => allowed.has(e.source) && allowed.has(e.target));
  const uniqueScopes = [...new Set(nodes.map((n) => n.packageScope).filter(Boolean))] as string[];
  const { pattern: detectedArchitecture, confidence: architectureConfidence } = detectArchitecture(
    nodes,
    edges,
    uniqueScopes,
  );
  const projectFiles = graph.projectFiles
    ? graph.projectFiles.filter((f) => allowed.has(f.path))
    : undefined;

  return {
    ...graph,
    meta: {
      ...graph.meta,
      projectName: `${graph.meta.projectName} · ${process.name}`,
      detectedArchitecture,
      architectureConfidence,
      overallHealthScore: calculateOverallHealthScore(nodes),
    },
    nodes,
    edges,
    ...(projectFiles !== undefined ? { projectFiles } : {}),
  };
}

