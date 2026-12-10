import * as fs from 'fs/promises';
import * as path from 'path';
import type { BinaryExtractionInfo } from '@analysoft/types';
import type { AdapterExtractParams, BinaryAdapter } from './adapter-types';
import { parseAsarHeader } from './asar-header';
import { isSafeExtractSlice } from './asar-validation';

export { parseAsarHeader } from './asar-header';

const MAX_EXTRACTED_BYTES = 150 * 1024 * 1024;

export async function extractAsarArchive(
  asarPath: string,
  outputDir: string,
): Promise<{ extractedFilesCount: number; notes: string[] }> {
  const buf = await fs.readFile(asarPath);
  const { dataOffset, files, truncated } = parseAsarHeader(buf);
  const resolvedRoot = path.resolve(outputDir);
  await fs.mkdir(resolvedRoot, { recursive: true });

  let totalBytes = 0;
  let extracted = 0;
  let skippedInvalid = 0;
  const notes: string[] = [];
  if (truncated) notes.push('Se alcanzó el límite máximo de 2000 archivos dentro del ASAR.');

  for (const entry of files) {
    if (totalBytes + entry.size > MAX_EXTRACTED_BYTES) {
      notes.push('Se alcanzó el límite de 150 MB extraídos.');
      break;
    }
    const target = path.resolve(resolvedRoot, entry.relPath);
    const start = dataOffset + entry.offset;
    const end = start + entry.size;
    if (!isSafeExtractSlice(resolvedRoot, target, start, end, dataOffset, buf.length)) {
      skippedInvalid++;
      continue;
    }

    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, buf.subarray(start, end));
    totalBytes += entry.size;
    extracted++;
  }

  if (skippedInvalid > 0) {
    notes.push(`Se omitieron ${skippedInvalid} entrada(s) ASAR fuera de rango o con ruta insegura.`);
  }

  return { extractedFilesCount: extracted, notes };
}

export const electronAsarAdapter: BinaryAdapter = {
  name: 'electron-asar',
  supports: (tech, asarPath) => tech === 'electron' && Boolean(asarPath),
  async extract({ asarPath, outputDir }: AdapterExtractParams): Promise<BinaryExtractionInfo> {
    if (!asarPath) {
      return {
        attempted: false,
        succeeded: false,
        adapter: 'electron-asar',
        toolUsed: 'built-in-asar',
        extractedFilesCount: 0,
        outputPath: null,
        confidence: 'none',
        notes: ['No se encontró archivo app.asar junto al ejecutable.'],
      };
    }

    try {
      const { extractedFilesCount, notes } = await extractAsarArchive(asarPath, outputDir);
      return {
        attempted: true,
        succeeded: extractedFilesCount > 0,
        adapter: 'electron-asar',
        toolUsed: 'built-in-asar',
        extractedFilesCount,
        outputPath: outputDir,
        confidence: extractedFilesCount > 0 ? 'high' : 'low',
        notes,
      };
    } catch (err) {
      return {
        attempted: true,
        succeeded: false,
        adapter: 'electron-asar',
        toolUsed: 'built-in-asar',
        extractedFilesCount: 0,
        outputPath: null,
        confidence: 'none',
        notes: [`Error al extraer ASAR: ${err instanceof Error ? err.message : String(err)}`],
      };
    }
  },
};
