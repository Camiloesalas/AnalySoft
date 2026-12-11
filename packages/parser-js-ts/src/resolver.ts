import * as ts from 'typescript';
import * as fs from 'fs';
import * as path from 'path';

const configCache = new Map<string, ts.CompilerOptions>();

function getCompilerOptions(dir: string): ts.CompilerOptions {
  let currentDir = dir;
  while (true) {
    for (const fileName of ['tsconfig.json', 'jsconfig.json']) {
      const configPath = path.join(currentDir, fileName);
      if (configCache.has(configPath)) {
        return configCache.get(configPath)!;
      }

      if (fs.existsSync(configPath)) {
        const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
        if (!configFile.error) {
          const parsed = ts.parseJsonConfigFileContent(
            configFile.config,
            ts.sys,
            currentDir,
          );
          const opts: ts.CompilerOptions = { allowJs: true, ...parsed.options };
          configCache.set(configPath, opts);
          return opts;
        }
      }
    }

    const parent = path.dirname(currentDir);
    if (parent === currentDir) break;
    currentDir = parent;
  }

  return { moduleResolution: ts.ModuleResolutionKind.NodeJs, allowJs: true };
}

export function resolveImport(
  specifier: string,
  containingFile: string,
): string | null {
  const dir = path.dirname(containingFile);
  const options = getCompilerOptions(dir);

  const resolved = ts.resolveModuleName(
    specifier,
    containingFile,
    options,
    ts.sys,
  );

  if (resolved.resolvedModule) {
    return resolved.resolvedModule.resolvedFileName.replace(/\\/g, '/');
  }

  return null;
}
