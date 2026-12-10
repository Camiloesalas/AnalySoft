import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { BinaryAuditMode } from '@analysoft/types';
import { assertNotSystemPath, assertWithinAllowedBase } from '../analyze/helpers/path-guards';

const ALLOWED_EXTENSIONS = new Set(['.exe', '.dll', '.asar']);

export function validateBinaryFilePath(binaryPath: string): string {
  if (!binaryPath || binaryPath.includes('\0')) {
    throw new BadRequestException('Ruta de binario inválida');
  }

  const trimmed = binaryPath.trim();
  if (trimmed.startsWith('\\\\') || trimmed.startsWith('//')) {
    throw new ForbiddenException('No se permiten rutas de red UNC');
  }

  const resolved = path.resolve(path.normalize(trimmed));
  assertNotSystemPath(resolved);
  if (!fs.existsSync(resolved)) {
    throw new BadRequestException('El archivo ejecutable no existe');
  }

  const realPath = fs.realpathSync.native(resolved);
  assertNotSystemPath(realPath);
  assertWithinAllowedBase(realPath);

  if (!fs.statSync(realPath).isFile()) {
    throw new BadRequestException('La ruta debe apuntar a un archivo (.exe, .dll o .asar)');
  }

  const ext = path.extname(realPath).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new BadRequestException('Solo se admiten archivos .exe, .dll o .asar');
  }

  return realPath;
}

/**
 * Always creates an ephemeral temp folder so scanning never leaves
 * untrusted extracted files permanently on the user's disk.
 */
export function createEphemeralWorkspaceDir(prefix = 'analysoft-bin-'): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

export function buildZipBaseName(realBinaryPath: string, mode: BinaryAuditMode): string {
  const stem = path.basename(realBinaryPath, path.extname(realBinaryPath));
  const safe = stem.replace(/[^A-Za-z0-9._-]/g, '_') || 'binary';
  return mode === 'recover' ? `${safe}-analysoft-project` : `${safe}-analysoft-audit`;
}

