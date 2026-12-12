import type { ArchitectureLayer, GraphNode, ProjectGraph } from '@analysoft/types';
import { detectArchitecture } from '../architecture-detector';
import { calculateOverallHealthScore, getProductionDependents } from '../health-scorer';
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

const NON_BUSINESS_ENTRYPOINT_RE =
  /(?:^|[/._-])(?:fixtures?|mocks?|seed(?:er|s)?|migrate|migrations?|openapi|open-api|swagger|codegen|benchmarks?|e2e)(?:[/._-]|$)/i;

const SHARED_BASE_PATTERNS = [
  'base\\.[^/]+',
  'abstract\\.[^/]+',
  'app\\.module\\.[^/]+',
  'types?\\.[^/]+',
  'enums?\\.[^/]+',
  'constants?\\.[^/]+',
  'decorators?\\.[^/]+',
  'database\\.[^/]+',
  'schema\\.[^/]+',
];

const GLOBAL_NOISE_FILE_RE = new RegExp(
  `(?:^|/)(?:${[
    ...SHARED_BASE_PATTERNS,
    'validation\\.[^/]+',
    'resource-paths\\.[^/]+',
    'bytes\\.[^/]+',
    'date\\.[^/]+',
    'misc\\.[^/]+',
  ].join('|')})$`,
  'i',
);

const SHARED_BARRIER_FILE_RE = new RegExp(
  `(?:^|/)(?:${[...SHARED_BASE_PATTERNS, 'index\\.[^/]+'].join('|')})$`,
  'i',
);

const BASE_CLASS_FILE_RE = /(?:^|\/)(?:base|abstract)\.[^/]+$/i;

const PROTECTED_BUSINESS_ROLES = new Set([
  'controller',
  'service',
  'repository',
  'guard',
  'strategy',
  'pipe',
  'interceptor',
  'filter',
  'api-route',
  'page',
  'screen',
]);

const SHARED_SUPPORT_ROLES = new Set([
  'dto',
  'guard',
  'strategy',
  'pipe',
  'interceptor',
  'filter',
  'middleware',
]);

const SHARED_HUB_FANOUT_LIMIT = 12;
const SHARED_HUB_MIN_FANIN = 12;

interface OutgoingLink {
  target: string;
  isTypeOnly: boolean;
}

function isProcessEntrypoint(node: GraphNode): boolean {
  const normalized = node.id.replace(/\\/g, '/');
  if (NON_BUSINESS_ENTRYPOINT_RE.test(normalized)) return false;
  if (node.frameworkRole && ENTRY_ROLES.has(node.frameworkRole)) return true;
  return ENTRY_PATH_RE.test(normalized);
}

function buildOutgoingAdjacency(graph: ProjectGraph): Map<string, OutgoingLink[]> {
  const outgoing = new Map<string, OutgoingLink[]>();
  for (const edge of graph.edges) {
    if (edge.source === edge.target) continue;
    const link: OutgoingLink = { target: edge.target, isTypeOnly: edge.type === 'type-import' };
    const list = outgoing.get(edge.source);
    if (list) list.push(link);
    else outgoing.set(edge.source, [link]);
  }
  return outgoing;
}

function buildNodesByFeatureDir(nodes: readonly GraphNode[]): Map<string, GraphNode[]> {
  const map = new Map<string, GraphNode[]>();
  for (const node of nodes) {
    const dir = extractFeatureDirectory(node.id);
    if (!dir) continue;
    const list = map.get(dir);
    if (list) list.push(node);
    else map.set(dir, [node]);
  }
  return map;
}

function isNonBusinessSeedCandidate(node: GraphNode): boolean {
  if (node.frameworkRole === 'module' || node.frameworkRole === 'bootstrap') return true;
  const normalized = node.id.replace(/\\/g, '/');
  return NON_BUSINESS_ENTRYPOINT_RE.test(normalized) || GLOBAL_NOISE_FILE_RE.test(normalized);
}

function collectSeedGroups(graph: ProjectGraph): Map<string, GraphNode[]> {
  const groups = new Map<string, GraphNode[]>();
  const addToGroup = (slug: string, node: GraphNode) => {
    const list = groups.get(slug);
    if (list) list.push(node);
    else groups.set(slug, [node]);
  };

  for (const node of graph.nodes) {
    if (!isProcessEntrypoint(node)) continue;
    const slug = extractProcessSlug(node.id);
    if (slug) addToGroup(slug, node);
  }

  if (groups.size < 2) {
    for (const node of graph.nodes) {
      if (isNonBusinessSeedCandidate(node)) continue;
      if (node.frameworkRole === 'service' || node.frameworkRole === 'plugin' || node.frameworkRole === 'parser') {
        const slug = extractProcessSlug(node.id);
        if (slug) addToGroup(slug, node);
      }
    }
  }

  if (groups.size < 2) {
    for (const node of graph.nodes) {
      if (isNonBusinessSeedCandidate(node)) continue;
      const slug = extractProcessSlug(node.id);
      if (slug) addToGroup(slug, node);
    }
  }

  return groups;
}

function isOmittedGlobalNoiseNode(
  node: GraphNode,
  slug: string,
  featureDirs: ReadonlySet<string>,
): boolean {
  const normalized = node.id.replace(/\\/g, '/');
  if (node.frameworkRole === 'module') return true;

  // Never omit nodes inside this process's own feature folder (e.g. `src/orders/validation.ts`)
  const nodeDir = extractFeatureDirectory(normalized);
  if (nodeDir && featureDirs.has(nodeDir)) return false;

  const nodeSlug = extractProcessSlug(normalized);
  if (nodeSlug === slug) return false;

  // Always omit shared base classes (`base.service.ts`) outside the process's own slug
  if (BASE_CLASS_FILE_RE.test(normalized)) return true;

  // Never omit genuine business roles (`validation.service.ts`, `database.service.ts`, etc.)
  if (node.frameworkRole && PROTECTED_BUSINESS_ROLES.has(node.frameworkRole)) return false;

  return GLOBAL_NOISE_FILE_RE.test(normalized);
}

function isSharedTraversalBarrier(
  node: GraphNode,
  slug: string,
  featureDirs: ReadonlySet<string>,
  allProcessSlugs: ReadonlySet<string>,
  outgoing: Map<string, OutgoingLink[]>,
  totalNodes: number,
): boolean {
  const normalized = node.id.replace(/\\/g, '/');
  if (node.frameworkRole === 'module' || node.frameworkRole === 'bootstrap') return true;

  const nodeSlug = extractProcessSlug(normalized);
  const nodeDir = extractFeatureDirectory(normalized);
  const isSameFeature = nodeSlug === slug || Boolean(nodeDir && featureDirs.has(nodeDir));
  if (isSameFeature) return false;

  if (SHARED_BARRIER_FILE_RE.test(normalized)) return true;

  if (node.frameworkRole === 'service' && nodeSlug && allProcessSlugs.has(nodeSlug)) {
    return true;
  }

  if ((outgoing.get(node.id)?.length ?? 0) >= SHARED_HUB_FANOUT_LIMIT) return true;

  const fanInThreshold = Math.max(SHARED_HUB_MIN_FANIN, Math.floor(totalNodes * 0.08));
  return getProductionDependents(node) >= fanInThreshold;
}

function seedFeatureSiblings(
  slug: string,
  featureDirs: ReadonlySet<string>,
  nodesByFeatureDir: Map<string, GraphNode[]>,
  included: Set<string>,
  expanded: Set<string>,
  queue: Array<{ id: string; depth: number }>,
): void {
  for (const dir of featureDirs) {
    for (const node of nodesByFeatureDir.get(dir) ?? []) {
      if (included.has(node.id)) continue;
      if (node.frameworkRole === 'module' || node.frameworkRole === 'bootstrap') continue;
      if (isProcessEntrypoint(node)) continue;

      const nodeSlug = extractProcessSlug(node.id);
      const dirSlug = dir.split('/').pop()?.toLowerCase() ?? '';
      const isSameProcessSibling = nodeSlug === slug;
      const isSharedDirSupport =
        nodeSlug === dirSlug &&
        node.frameworkRole !== null &&
        SHARED_SUPPORT_ROLES.has(node.frameworkRole);

      if (!isSameProcessSibling && !isSharedDirSupport) continue;

      included.add(node.id);
      expanded.add(node.id);
      queue.push({ id: node.id, depth: 0 });
    }
  }
}

function traceProcessNodeIds(
  slug: string,
  seeds: GraphNode[],
  allProcessSlugs: ReadonlySet<string>,
  nodeMap: Map<string, GraphNode>,
  nodesByFeatureDir: Map<string, GraphNode[]>,
  outgoing: Map<string, OutgoingLink[]>,
  maxDepth: number,
): string[] {
  const included = new Set<string>();
  const expanded = new Set<string>();
  const queue: Array<{ id: string; depth: number }> = [];
  const featureDirs = new Set<string>();

  for (const seed of seeds) {
    included.add(seed.id);
    expanded.add(seed.id);
    queue.push({ id: seed.id, depth: 0 });
    const fDir = extractFeatureDirectory(seed.id);
    if (fDir) featureDirs.add(fDir);
  }

  seedFeatureSiblings(slug, featureDirs, nodesByFeatureDir, included, expanded, queue);

  let cursor = 0;
  while (cursor < queue.length) {
    const current = queue[cursor++];
    if (current.depth >= maxDepth) continue;

    for (const link of outgoing.get(current.id) ?? []) {
      const nextNode = nodeMap.get(link.target);
      if (!nextNode) continue;
      if (isProcessEntrypoint(nextNode) && extractProcessSlug(nextNode.id) !== slug) continue;
      if (isOmittedGlobalNoiseNode(nextNode, slug, featureDirs)) continue;

      included.add(link.target);
      if (expanded.has(link.target) || link.isTypeOnly) continue;
      if (
        isSharedTraversalBarrier(
          nextNode,
          slug,
          featureDirs,
          allProcessSlugs,
          outgoing,
          nodeMap.size,
        )
      ) {
        continue;
      }

      expanded.add(link.target);
      queue.push({ id: link.target, depth: current.depth + 1 });
    }
  }

  return [...included].sort((a, b) => a.localeCompare(b));
}

function buildProcessSummary(
  slug: string,
  seeds: GraphNode[],
  nodeIds: string[],
  nodeMap: Map<string, GraphNode>,
  edges: ProjectGraph['edges'],
): Omit<ProjectProcess, 'index'> {
  const nodeSet = new Set(nodeIds);
  const processNodes = nodeIds.map((id) => nodeMap.get(id)).filter((n): n is GraphNode => Boolean(n));
  const processEdges = edges.filter((e) => nodeSet.has(e.source) && nodeSet.has(e.target));
  const layers = [
    ...new Set(
      processNodes
        .map((n) => n.layer)
        .filter((l): l is Exclude<ArchitectureLayer, null> => l !== null),
    ),
  ];

  return {
    id: slug,
    name: formatProcessName(slug),
    entryNodeIds: seeds.map((s) => s.id),
    nodeIds,
    fileCount: processNodes.length,
    edgeCount: processEdges.length,
    healthScore: calculateOverallHealthScore(processNodes),
    hasCycles: processEdges.some((e) => e.isCircular),
    layers,
  };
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
  const nodesByFeatureDir = buildNodesByFeatureDir(graph.nodes);
  const seedGroups = collectSeedGroups(graph);
  const allProcessSlugs = new Set(seedGroups.keys());

  const rawProcesses: Omit<ProjectProcess, 'index'>[] = [];
  const seenSignatures = new Set<string>();

  for (const [slug, seeds] of seedGroups.entries()) {
    const nodeIds = traceProcessNodeIds(
      slug,
      seeds,
      allProcessSlugs,
      nodeMap,
      nodesByFeatureDir,
      outgoing,
      maxDepth,
    );
    if (nodeIds.length === 0) continue;

    const signature = nodeIds.join('|');
    if (seenSignatures.has(signature)) continue;
    seenSignatures.add(signature);

    rawProcesses.push(buildProcessSummary(slug, seeds, nodeIds, nodeMap, graph.edges));
  }

  rawProcesses.sort((a, b) => {
    const aConnected = a.edgeCount > 0 ? 1 : 0;
    const bConnected = b.edgeCount > 0 ? 1 : 0;
    if (bConnected !== aConnected) return bConnected - aConnected;
    if (b.fileCount !== a.fileCount) return b.fileCount - a.fileCount;
    return a.name.localeCompare(b.name);
  });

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
