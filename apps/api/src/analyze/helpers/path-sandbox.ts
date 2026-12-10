import * as path from 'path';
import * as fs from 'fs';
import { ForbiddenException, BadRequestException, Logger } from '@nestjs/common';
import { assertNotSystemPath, assertWithinAllowedBase } from './path-guards';

export { countTotalFiles } from './file-counter';

export function validateAndSandboxPath(projectPath: string, _logger: Logger): string {
  if (!projectPath || projectPath.includes('\0')) {
    throw new BadRequestException('Invalid project path');
  }

  const trimmed = projectPath.trim();
  if (trimmed.startsWith('\\\\') || trimmed.startsWith('//')) {
    throw new ForbiddenException('UNC network paths are not permitted');
  }

  const resolvedPath = path.resolve(path.normalize(trimmed));
  assertNotSystemPath(resolvedPath);

  if (!fs.existsSync(resolvedPath)) {
    throw new BadRequestException('Project path does not exist');
  }

  const realPath = fs.realpathSync.native(resolvedPath);
  assertNotSystemPath(realPath);
  assertWithinAllowedBase(realPath);

  if (!fs.statSync(realPath).isDirectory()) {
    throw new BadRequestException('Project path must be a directory');
  }

  return realPath;
}
