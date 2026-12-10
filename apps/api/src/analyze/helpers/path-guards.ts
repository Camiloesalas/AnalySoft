import * as path from 'path';
import * as fs from 'fs';
import { ForbiddenException } from '@nestjs/common';

const FORBIDDEN_PATHS = [
  'c:\\windows',
  'c:\\program files',
  'c:\\program files (x86)',
  'c:\\system32',
  'c:\\programdata',
  '/etc',
  '/var',
  '/usr',
  '/bin',
  '/sbin',
  '/root',
  '/proc',
  '/sys',
  '/dev',
];

function normalizeForPlatform(target: string): string {
  return process.platform === 'win32' ? target.toLowerCase() : target;
}

function isWithinBase(targetPath: string, basePath: string): boolean {
  const rel = path.relative(normalizeForPlatform(basePath), normalizeForPlatform(targetPath));
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

export function assertNotSystemPath(candidatePath: string): void {
  const lower = candidatePath.toLowerCase();
  const isForbidden = FORBIDDEN_PATHS.some(
    (fp) => lower === fp || lower.startsWith(`${fp}${path.sep}`),
  );
  if (isForbidden) {
    throw new ForbiddenException('Access to system path is strictly forbidden');
  }
}

export function assertWithinAllowedBase(realPath: string): void {
  const allowedBasePath = process.env.ALLOWED_BASE_PATH;
  if (!allowedBasePath) return;

  const resolvedAllowed = path.resolve(path.normalize(allowedBasePath));
  const realAllowed = fs.existsSync(resolvedAllowed)
    ? fs.realpathSync.native(resolvedAllowed)
    : resolvedAllowed;

  if (!isWithinBase(realPath, realAllowed)) {
    throw new ForbiddenException('Project path is outside the allowed workspace directory');
  }
}

