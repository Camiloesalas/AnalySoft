import * as fs from 'fs/promises';
import * as path from 'path';
import type { BinaryAuditReport, ProjectGraph } from '@analysoft/types';
import { materializeNativeFolders, writeSafeFile } from './native-workspace-folders';

function buildReadme(
  report: BinaryAuditReport,
  graph: ProjectGraph,
  isNativeMaterialized: boolean,
): string {
  const byLayer = new Map<string, string[]>();
  for (const node of graph.nodes) {
    const key = node.layer ?? 'unclassified';
    const list = byLayer.get(key) ?? [];
    list.push(node.id);
    byLayer.set(key, list);
  }

  const layerLines = Array.from(byLayer.entries()).flatMap(([layer, ids]) => [
    `### Capa: \`${layer}\` (${ids.length})`,
    ...ids.slice(0, 40).map((id) => `- \`${id}\``),
    '',
  ]);

  const folderGuide = isNativeMaterialized
    ? [
        `- \`bin/\` — Ficha técnica del ejecutable PE`,
        `- \`sections/\` — Secciones PE y entropía`,
        `- \`capabilities/\` — Capacidades nativas inferidas`,
        `- \`imports/\` — DLLs y funciones Win32 importadas`,
      ]
    : [`- Código fuente y manifiestos recuperados en sus carpetas originales`];

  return [
    `# ${report.fileName} — Workspace Extraído por AnalySoft`,
    '',
    `- **Tecnología:** ${report.technologyLabel}`,
    `- **Riesgo de clonación:** ${report.clonabilityRiskScore} / 100 (${report.riskLevel.toUpperCase()})`,
    `- **Nodos analizados:** ${graph.nodes.length} | **Dependencias:** ${graph.edges.length}`,
    '',
    `## Estructura de esta carpeta`,
    `- \`ANALYSOFT-BINARY-REPORT.md\` — Informe técnico completo, blueprint y diagrama Mermaid`,
    `- \`analysoft-binary-audit.json\` — Datos completos en JSON`,
    `- \`findings/secrets-and-urls.md\` — Hallazgos de seguridad, rutas \`.pdb\` y recomendaciones`,
    ...folderGuide,
    '',
    `## Mapa por Capas`,
    ...layerLines,
  ].join('\n');
}

function buildFindingsDoc(report: BinaryAuditReport): string {
  const findingLines =
    report.findings.length > 0
      ? report.findings.map((f) => `- **[${f.severity.toUpperCase()}] ${f.label}:** \`${f.preview}\``)
      : ['- Sin hallazgos críticos ni secretos en texto plano.'];

  const recLines = report.recommendations.map(
    (r) => `- **[${r.priority.toUpperCase()}] ${r.title}:** ${r.detail}`,
  );

  return [
    `# Hallazgos y Recomendaciones — ${report.fileName}`,
    '',
    `## Hallazgos Estáticos (${report.findings.length})`,
    ...findingLines,
    '',
    `## Recomendaciones (${report.recommendations.length})`,
    ...recLines,
    '',
  ].join('\n');
}

export async function materializeBinaryWorkspace(
  outputDir: string,
  report: BinaryAuditReport,
  graph: ProjectGraph,
): Promise<{ generatedDocsCount: number }> {
  const resolvedRoot = path.resolve(outputDir);
  await fs.mkdir(resolvedRoot, { recursive: true });

  const isNativeMaterialized = !report.extraction.succeeded;
  let generatedDocsCount = 2;

  await writeSafeFile(resolvedRoot, 'README.md', buildReadme(report, graph, isNativeMaterialized));
  await writeSafeFile(resolvedRoot, 'findings/secrets-and-urls.md', buildFindingsDoc(report));

  if (isNativeMaterialized) {
    generatedDocsCount += await materializeNativeFolders(resolvedRoot, report);
  }

  return { generatedDocsCount };
}
