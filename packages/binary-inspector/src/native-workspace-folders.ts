import * as fs from 'fs/promises';
import * as path from 'path';
import type { BinaryAuditReport, PeImportEntry, PeSectionInfo } from '@analysoft/types';
import { CAPABILITY_LABELS } from './native-capabilities';

export function sanitizeFileName(raw: string): string {
  const cleaned = raw.replace(/[^A-Za-z0-9._-]/g, '_').replace(/\.{2,}/g, '_');
  return !cleaned || cleaned === '.' ? 'unnamed' : cleaned;
}

export async function writeSafeFile(
  rootDir: string,
  relPath: string,
  content: string,
): Promise<boolean> {
  const target = path.resolve(rootDir, relPath);
  const rel = path.relative(rootDir, target);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return false;
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, content, 'utf-8');
  return true;
}

function buildBinaryCard(report: BinaryAuditReport): string {
  return [
    `# ${report.fileName}`,
    `- **Tecnología:** ${report.technologyLabel}`,
    `- **Tamaño:** ${report.fileSizeBytes} bytes`,
    `- **Arquitectura:** ${report.is64Bit ? '64-bit' : '32-bit'}`,
    `- **Firma Authenticode:** ${report.isSigned ? 'Presente' : 'Ausente'}`,
    `- **Empaquetador:** ${report.packerDetected ?? 'Ninguno'}`,
    `- **PDB:** ${report.pdbPath ?? 'No expuesto'}`,
    `- **Entropía promedio:** ${report.averageEntropy.toFixed(2)}`,
  ].join('\n');
}

function buildSectionCard(sec: PeSectionInfo): string {
  return [
    `# Sección PE \`${sec.name}\``,
    `- **Tamaño raw:** ${sec.rawSize} bytes`,
    `- **Tamaño virtual:** ${sec.virtualSize} bytes`,
    `- **Entropía:** ${sec.entropy.toFixed(2)} (${sec.isHighEntropy ? 'Alta' : 'Normal'})`,
    `- **Ejecutable:** ${sec.isExecutable ? 'Sí' : 'No'}`,
  ].join('\n');
}

function buildImportCard(imp: PeImportEntry): string {
  const fnLines =
    imp.functions.length > 0
      ? imp.functions.map((fn) => `- \`${fn}\``)
      : ['- _Solo ordinales o sin nombres_'];
  return [
    `# DLL Importada: \`${imp.dll}\``,
    `- **Categoría:** ${CAPABILITY_LABELS[imp.category]}`,
    `- **Total APIs importadas:** ${imp.functions.length}`,
    '',
    `## Funciones`,
    ...fnLines,
  ].join('\n');
}

export async function materializeNativeFolders(
  rootDir: string,
  report: BinaryAuditReport,
): Promise<number> {
  let count = Number(
    await writeSafeFile(rootDir, `bin/${sanitizeFileName(report.fileName)}.md`, buildBinaryCard(report)),
  );

  for (const sec of report.sections) {
    count += Number(
      await writeSafeFile(rootDir, `sections/${sanitizeFileName(sec.name)}.md`, buildSectionCard(sec)),
    );
  }

  const imports = report.imports ?? [];
  const categories = [...new Set(imports.map((i) => i.category))];

  for (const cat of categories) {
    const catImports = imports.filter((i) => i.category === cat);
    const lines = [
      `# Capacidad: ${CAPABILITY_LABELS[cat]}`,
      '',
      ...catImports.map((i) => `- **${i.dll}**: ${i.functions.join(', ') || 'Sin símbolos nombrados'}`),
    ];
    count += Number(await writeSafeFile(rootDir, `capabilities/${cat}.md`, lines.join('\n')));
  }

  for (const imp of imports) {
    count += Number(
      await writeSafeFile(rootDir, `imports/${sanitizeFileName(imp.dll)}.md`, buildImportCard(imp)),
    );
  }

  return count;
}
