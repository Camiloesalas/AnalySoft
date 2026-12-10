import type { BinaryAuditReport, GraphEdge } from '@analysoft/types';

export function formatPeImportsTable(report: BinaryAuditReport): string[] {
  const imports = report.imports ?? [];
  if (imports.length === 0) return [];
  const caps = (report.capabilities ?? []).join(', ');
  return [
    '',
    `## Imports PE (DLLs y APIs de Windows — ${imports.length} DLLs)`,
    ...(caps ? [`- **Capacidades detectadas:** ${caps}`, ''] : []),
    '| DLL | Categoría | APIs importadas (muestra) |',
    '| --- | --- | --- |',
    ...imports.map(
      (imp) =>
        `| \`${imp.dll}\` | ${imp.category} | ${imp.functions.slice(0, 8).join(', ') || '_ordinales/vacío_'} |`,
    ),
  ];
}

export function formatMermaidGraph(edges: GraphEdge[]): string[] {
  if (edges.length === 0) return [];

  const idMap = new Map<string, string>();
  const getId = (file: string): string => {
    const existing = idMap.get(file);
    if (existing) return existing;
    const next = `N${idMap.size + 1}`;
    idMap.set(file, next);
    return next;
  };

  const lines = ['', `## Diagrama de Dependencias (Mermaid)`, '', '```mermaid', 'flowchart LR'];
  for (const edge of edges.slice(0, 30)) {
    const sId = getId(edge.source);
    const tId = getId(edge.target);
    const sLabel = edge.source.replace(/"/g, "'");
    const tLabel = edge.target.replace(/"/g, "'");
    const arrow = edge.isCircular ? '-.->|ciclo|' : '-->';
    lines.push(`  ${sId}["${sLabel}"] ${arrow} ${tId}["${tLabel}"]`);
  }
  lines.push('```');
  return lines;
}

export function formatDependencyTable(edges: GraphEdge[]): string[] {
  if (edges.length === 0) return [];
  return [
    '',
    `## Mapa de Dependencias entre Módulos (${edges.length})`,
    '| Origen | Destino | Tipo | Circular |',
    '| --- | --- | --- | :---: |',
    ...edges.slice(0, 100).map(
      (e) => `| \`${e.source}\` | \`${e.target}\` | ${e.type} | ${e.isCircular ? 'Sí' : 'No'} |`,
    ),
  ];
}

