import type { GraphNode, ProjectFileEntry, ProjectFileKind } from '@analysoft/types';

export type FileTreeMode = 'all' | 'code';

export interface DirectoryTreeNode {
  name: string;
  path: string;
  isFolder: boolean;
  children: DirectoryTreeNode[];
  graphNode?: GraphNode;
  healthScore?: number;
  fileKind?: ProjectFileKind;
  fileCount: number;
}

function normalizePosix(p: string): string {
  return p.replace(/\\/g, '/').replace(/^\.\/+/, '').replace(/^\/+/, '');
}

function insertEntry(
  root: DirectoryTreeNode,
  rawPath: string,
  graphNode: GraphNode | undefined,
  fileKind: ProjectFileKind | undefined,
): void {
  const cleanPath = normalizePosix(rawPath);
  if (!cleanPath) return;

  const parts = cleanPath.split('/');
  let current = root;

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    const isFile = i === parts.length - 1;
    const currentPath = parts.slice(0, i + 1).join('/');

    let existing = current.children.find((child) => child.name === part && child.isFolder === !isFile);

    if (!existing) {
      existing = {
        name: part,
        path: currentPath,
        isFolder: !isFile,
        children: [],
        graphNode: isFile ? graphNode : undefined,
        healthScore: isFile ? graphNode?.healthScore : undefined,
        fileKind: isFile ? fileKind : undefined,
        fileCount: isFile ? 1 : 0,
      };
      current.children.push(existing);
    } else if (isFile && graphNode && !existing.graphNode) {
      existing.graphNode = graphNode;
      existing.healthScore = graphNode.healthScore;
      existing.fileKind = fileKind ?? existing.fileKind;
    }

    if (!isFile) {
      current = existing;
    }
  }
}

function finalizeTree(node: DirectoryTreeNode): number {
  if (!node.isFolder) return 1;

  node.children.sort((a, b) => {
    if (a.isFolder && !b.isFolder) return -1;
    if (!a.isFolder && b.isFolder) return 1;
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  });

  let total = 0;
  for (const child of node.children) {
    total += finalizeTree(child);
  }
  node.fileCount = total;
  return total;
}

export function buildDirectoryTree(
  nodes: GraphNode[],
  projectFiles?: ProjectFileEntry[],
  mode: FileTreeMode = 'all',
): DirectoryTreeNode {
  const root: DirectoryTreeNode = {
    name: 'root',
    path: '',
    isFolder: true,
    children: [],
    fileCount: 0,
  };

  const nodeByPath = new Map<string, GraphNode>();
  for (const node of nodes) {
    nodeByPath.set(normalizePosix(node.id), node);
  }

  const useFullProject = mode === 'all' && Array.isArray(projectFiles) && projectFiles.length > 0;

  if (useFullProject) {
    const seen = new Set<string>();
    for (const entry of projectFiles) {
      const normalized = normalizePosix(entry.path);
      if (!normalized || seen.has(normalized)) continue;
      seen.add(normalized);
      const matchedNode = nodeByPath.get(normalized);
      insertEntry(root, normalized, matchedNode, entry.kind);
    }

    for (const node of nodes) {
      const normalized = normalizePosix(node.id);
      if (seen.has(normalized)) continue;
      seen.add(normalized);
      insertEntry(root, normalized, node, 'code');
    }
  } else {
    for (const node of nodes) {
      insertEntry(root, node.id, node, 'code');
    }
  }

  finalizeTree(root);
  return root;
}

export function filterDirectoryTree(
  node: DirectoryTreeNode,
  rawQuery: string,
): DirectoryTreeNode {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return node;

  const filterNode = (current: DirectoryTreeNode): DirectoryTreeNode | null => {
    if (!current.isFolder) {
      return current.path.toLowerCase().includes(query) ? current : null;
    }

    const filteredChildren: DirectoryTreeNode[] = [];
    for (const child of current.children) {
      const matched = filterNode(child);
      if (matched) filteredChildren.push(matched);
    }

    if (filteredChildren.length === 0 && !current.path.toLowerCase().includes(query)) {
      return null;
    }

    const fileCount = filteredChildren.reduce((sum, child) => sum + child.fileCount, 0);
    return {
      ...current,
      children: filteredChildren,
      fileCount,
    };
  };

  return (
    filterNode(node) ?? {
      name: 'root',
      path: '',
      isFolder: true,
      children: [],
      fileCount: 0,
    }
  );
}
