import * as fs from 'fs';
import * as path from 'path';

function matchGoPath(relativePath: string, fileIds: Set<string>): string | null {
  for (const id of fileIds) {
    if (!id.endsWith('.go')) continue;
    const dir = path.dirname(id).replace(/\\/g, '/');
    if (dir === relativePath || dir.endsWith('/' + relativePath)) {
      return id;
    }
  }
  return null;
}

export function resolveGoImport(
  specifier: string,
  goModulePath: string | null,
  fileIds: Set<string>,
): string | null {
  if (
    !specifier.includes('.') ||
    specifier.startsWith('golang.org/') ||
    specifier.startsWith('google.golang.org/')
  ) {
    return null;
  }

  if (goModulePath && specifier.startsWith(goModulePath + '/')) {
    return matchGoPath(specifier.slice(goModulePath.length + 1), fileIds);
  }
  if (goModulePath && specifier === goModulePath) {
    return matchGoPath('', fileIds);
  }

  return matchGoPath(specifier, fileIds);
}

export function readGoModulePath(projectRoot: string): string | null {
  try {
    const content = fs.readFileSync(path.join(projectRoot, 'go.mod'), 'utf-8');
    const match = content.match(/^module\s+(\S+)/m);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

