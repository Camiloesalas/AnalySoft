import type { GraphEdge, GraphNode } from '@analysoft/types';
import type { ExtractedManifestSummary } from './manifest-extractor';
import { formatDependencyTable, formatMermaidGraph } from './report-mermaid';

const ENTRY_NAMES = new Set(['main.js', 'index.js', 'index.ts', 'program.cs', 'startup.cs', 'app.js']);

function detectEntryPoints(nodes: GraphNode[]): GraphNode[] {
  return nodes
    .filter((n) => {
      const base = (n.id.split('/').pop() ?? n.id).toLowerCase();
      return (
        n.frameworkRole === 'bootstrap' ||
        ENTRY_NAMES.has(base) ||
        (n.metrics.fanIn === 0 && n.metrics.fanOut > 0)
      );
    })
    .slice(0, 10);
}

function formatManifestSection(manifest?: ExtractedManifestSummary): string[] {
  if (!manifest) return [];
  const lines: string[] = ['', `## Manifiesto de Librerías y Superficie Externa`];
  if (manifest.targetFramework) lines.push(`- **Target Framework:** \`${manifest.targetFramework}\``);
  if (manifest.mainEntry) lines.push(`- **Punto de entrada declarado:** \`${manifest.mainEntry}\``);

  if (manifest.dependencies.length > 0) {
    lines.push(
      '',
      '| Paquete | Versión | Origen |',
      '| --- | --- | --- |',
      ...manifest.dependencies.slice(0, 50).map((d) => `| \`${d.name}\` | \`${d.version}\` | ${d.source} |`),
    );
  } else {
    lines.push('- _No se encontraron manifiestos de dependencias (`package.json` / `.csproj`)._');
  }

  if (manifest.endpoints.length > 0) {
    lines.push('', `### Canales IPC / Rutas HTTP / Endpoints detectados (${manifest.endpoints.length})`);
    lines.push(...manifest.endpoints.map((ep) => `- \`${ep}\``));
  }
  return lines;
}

export function formatBlueprintSections(
  nodes: GraphNode[],
  edges: GraphEdge[],
  manifest?: ExtractedManifestSummary,
): string[] {
  const lines: string[] = [];

  if (nodes.length > 0) {
    const entries = detectEntryPoints(nodes);
    const hubs = [...nodes]
      .sort((a, b) => b.metrics.fanIn - a.metrics.fanIn || b.loc - a.loc)
      .slice(0, 10);

    lines.push('', `## Guía de Reconstrucción (Entry Points y Módulos Núcleo)`);
    lines.push(
      entries.length > 0
        ? `- **Puntos de entrada:** ${entries.map((n) => `\`${n.id}\``).join(', ')}`
        : '- **Puntos de entrada:** _No se detectaron entry points explícitos._',
    );
    lines.push(
      '',
      '| Módulo Núcleo | Dependientes (fanIn) | Salientes (fanOut) | LOC |',
      '| --- | ---: | ---: | ---: |',
      ...hubs.map((n) => `| \`${n.id}\` | ${n.metrics.fanIn} | ${n.metrics.fanOut} | ${n.loc} |`),
    );
  }

  lines.push(...formatManifestSection(manifest));
  lines.push(...formatMermaidGraph(edges));
  lines.push(...formatDependencyTable(edges));
  return lines;
}
