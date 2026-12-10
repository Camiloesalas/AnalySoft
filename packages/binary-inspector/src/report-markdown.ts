import type { BinaryAuditReport, GraphEdge, GraphNode } from '@analysoft/types';
import type { ExtractedManifestSummary } from './manifest-extractor';
import { formatBlueprintSections } from './report-blueprint';
import { formatPeImportsTable } from './report-mermaid';

function formatSectionsTable(report: BinaryAuditReport): string[] {
  if (report.sections.length === 0) return ['_Sin secciones PE (archivo contenedor o formato no PE)._'];
  const rows = [
    '| Sección | Tamaño (bytes) | Entropía | Ejecutable | Alta entropía |',
    '| --- | ---: | ---: | :---: | :---: |',
    ...report.sections.map(
      (s) =>
        `| \`${s.name}\` | ${s.rawSize} | ${s.entropy.toFixed(2)} | ${s.isExecutable ? 'Sí' : 'No'} | ${s.isHighEntropy ? 'Sí' : 'No'} |`,
    ),
  ];
  return rows;
}

function formatFindings(report: BinaryAuditReport): string[] {
  if (report.findings.length === 0) {
    return ['- Sin secretos en texto plano ni rutas `.pdb` detectadas.'];
  }
  return report.findings.map(
    (f) => `- **[${f.severity.toUpperCase()}] ${f.label}:** \`${f.preview}\``,
  );
}

function formatExtractedInventory(nodes: GraphNode[]): string[] {
  if (nodes.length === 0) {
    return ['_No se extrajeron archivos fuente analizables (solo auditoría estática)._'];
  }
  const rows = [
    '| Archivo | Lenguaje | Rol | LOC | Salud |',
    '| --- | --- | --- | ---: | ---: |',
    ...nodes.slice(0, 200).map(
      (n) =>
        `| \`${n.id}\` | ${n.language} | ${n.frameworkRole ?? 'unclassified'} | ${n.loc} | ${n.healthScore} |`,
    ),
  ];
  if (nodes.length > 200) {
    rows.push('', `_...y ${nodes.length - 200} archivos adicionales._`);
  }
  return rows;
}

export function buildBinaryAuditMarkdown(
  report: BinaryAuditReport,
  extractedNodes: GraphNode[] = [],
  extractedEdges: GraphEdge[] = [],
  manifest?: ExtractedManifestSummary,
): string {
  const lines: string[] = [
    `# AnalySoft — Informe de Auditoría de Ejecutable`,
    '',
    `- **Archivo:** \`${report.fileName}\``,
    `- **Fecha:** ${report.analyzedAt}`,
    `- **Modo:** ${report.mode === 'recover' ? 'Recuperación de proyecto' : 'Auditoría estática'}`,
    `- **Tecnología detectada:** ${report.technologyLabel}`,
    `- **Arquitectura:** ${report.is64Bit ? '64-bit' : '32-bit / Contenedor'}`,
    `- **Firma digital (Authenticode):** ${report.isSigned ? 'Presente' : 'Ausente'}`,
    `- **Empaquetador / Protector:** ${report.packerDetected ?? 'Ninguno detectado'}`,
    `- **Entropía promedio:** ${report.averageEntropy.toFixed(2)} / 8.00`,
    `- **Legibilidad recuperada:** ${report.readabilityScore !== null ? `${report.readabilityScore}%` : 'N/A'}`,
    `- **Riesgo de clonación:** **${report.clonabilityRiskScore} / 100 (${report.riskLevel.toUpperCase()})**`,
    '',
    `## Estado de Extracción`,
    `- **Adaptador:** ${report.extraction.adapter ?? 'Ninguno'}`,
    `- **Archivos extraídos:** ${report.extraction.extractedFilesCount} (confianza: ${report.extraction.confidence})`,
    ...(report.extraction.outputPath ? [`- **Carpeta de salida:** \`${report.extraction.outputPath}\``] : []),
    ...report.extraction.notes.map((n) => `- ${n}`),
    '',
    `## Hallazgos Estáticos (${report.findings.length})`,
    ...formatFindings(report),
    '',
    `## Recomendaciones de Protección (${report.recommendations.length})`,
    ...report.recommendations.map(
      (r) => `- **[${r.priority.toUpperCase()}] ${r.title}:** ${r.detail}`,
    ),
    '',
    `## Secciones PE y Entropía`,
    ...formatSectionsTable(report),
    ...formatPeImportsTable(report),
    '',
    `## Inventario de Archivos Extraídos (${extractedNodes.length})`,
    ...formatExtractedInventory(extractedNodes),
    ...formatBlueprintSections(extractedNodes, extractedEdges, manifest),
    '',
  ];

  return lines.join('\n');
}

