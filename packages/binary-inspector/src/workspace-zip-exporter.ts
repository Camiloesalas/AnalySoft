import * as fs from 'fs/promises';
import * as path from 'path';
import { sanitizeFileName } from './native-workspace-folders';
import { buildZipBuffer, type ZipEntry } from './zip-writer';

/**
 * Executable and script extensions excluded from exported ZIP archives so
 * untrusted binaries never drop runnable payloads onto the user's machine.
 */
export const QUARANTINED_EXTENSIONS = new Set([
  '.exe', '.dll', '.sys', '.scr', '.com', '.pif', '.msi', '.msp',
  '.bat', '.cmd', '.ps1', '.psm1', '.vbs', '.vbe', '.wsf', '.hta',
  '.cpl', '.node', '.so', '.dylib', '.jar', '.apk', '.sh', '.reg', '.lnk',
]);

const MAX_ZIP_FILES = 2000;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_TOTAL_BYTES = 50 * 1024 * 1024;

export interface WorkspaceZipResult {
  buffer: Buffer;
  filesIncluded: number;
  quarantinedFiles: string[];
  skippedFiles: string[];
}

interface WalkState {
  entries: ZipEntry[];
  quarantinedFiles: string[];
  skippedFiles: string[];
  totalBytes: number;
}

function buildQuarantineNotice(quarantined: string[], skipped: string[]): string {
  const lines = [
    '# Archivos excluidos por seguridad (Cuarentena AnalySoft)',
    '',
    'Para evitar la descarga accidental de ejecutables, librerías nativas o scripts potencialmente',
    'maliciosos contenidos dentro del binario analizado, AnalySoft excluyó los siguientes archivos',
    'del archivo `.zip` generado:',
    '',
  ];
  if (quarantined.length > 0) {
    lines.push(`## Ejecutables y scripts bloqueados (${quarantined.length})`);
    lines.push(...quarantined.map((p) => `- \`${p}\``), '');
  }
  if (skipped.length > 0) {
    lines.push(`## Archivos omitidos por límite de tamaño/cantidad (${skipped.length})`);
    lines.push(...skipped.map((p) => `- \`${p}\``), '');
  }
  return lines.join('\n');
}

async function walkWorkspace(
  dir: string,
  relPrefix: string,
  rootFolder: string,
  state: WalkState,
): Promise<void> {
  const items = await fs.readdir(dir, { withFileTypes: true });
  items.sort((a, b) => a.name.localeCompare(b.name));

  for (const item of items) {
    if (item.isSymbolicLink()) continue;
    const relPath = relPrefix ? `${relPrefix}/${item.name}` : item.name;
    const fullPath = path.join(dir, item.name);

    if (item.isDirectory()) {
      await walkWorkspace(fullPath, relPath, rootFolder, state);
      continue;
    }
    if (!item.isFile()) continue;

    const ext = path.extname(item.name).toLowerCase();
    if (QUARANTINED_EXTENSIONS.has(ext)) {
      state.quarantinedFiles.push(relPath);
      continue;
    }

    const stat = await fs.stat(fullPath);
    const overLimits =
      state.entries.length >= MAX_ZIP_FILES ||
      stat.size > MAX_FILE_BYTES ||
      state.totalBytes + stat.size > MAX_TOTAL_BYTES;
    if (overLimits) {
      state.skippedFiles.push(relPath);
      continue;
    }

    const data = await fs.readFile(fullPath);
    state.totalBytes += data.length;
    state.entries.push({ name: `${rootFolder}/${relPath}`, data });
  }
}

/**
 * Packs a materialized workspace directory into a safe in-memory ZIP archive,
 * automatically quarantining embedded executables and runnable scripts.
 */
export async function exportWorkspaceToZip(
  workspaceDir: string,
  rootFolderName: string,
): Promise<WorkspaceZipResult> {
  const safeRoot = sanitizeFileName(rootFolderName);
  const state: WalkState = {
    entries: [],
    quarantinedFiles: [],
    skippedFiles: [],
    totalBytes: 0,
  };

  await walkWorkspace(path.resolve(workspaceDir), '', safeRoot, state);

  if (state.quarantinedFiles.length > 0 || state.skippedFiles.length > 0) {
    const notice = buildQuarantineNotice(state.quarantinedFiles, state.skippedFiles);
    const noticePath = `${safeRoot}/findings/quarantined-files.md`;
    const filtered = state.entries.filter((e) => e.name !== noticePath);
    filtered.push({ name: noticePath, data: Buffer.from(notice, 'utf-8') });
    state.entries = filtered;
  }

  return {
    buffer: buildZipBuffer(state.entries),
    filesIncluded: state.entries.length,
    quarantinedFiles: state.quarantinedFiles,
    skippedFiles: state.skippedFiles,
  };
}

