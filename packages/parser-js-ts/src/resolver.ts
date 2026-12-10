import * as ts from 'typescript';
import * as fs from 'fs';
import * as path from 'path';

// Cache for tsconfigs
const configCache = new Map<string, ts.CompilerOptions>();

function getCompilerOptions(dir: string): ts.CompilerOptions {
  let currentDir = dir;
  while (true) {
    const configPath = path.join(currentDir, 'tsconfig.json');
    if (configCache.has(configPath)) {
      return configCache.get(configPath)!;
    }

    if (fs.existsSync(configPath)) {
      const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
      if (!configFile.error) {
        const parsed = ts.parseJsonConfigFileContent(
          configFile.config,
          ts.sys,
          currentDir
        );
        configCache.set(configPath, parsed.options);
        return parsed.options;
      }
    }

    const parent = path.dirname(currentDir);
    if (parent === currentDir) {
      break;
    }
    currentDir = parent;
  }
  
  // Default fallback
  return { moduleResolution: ts.ModuleResolutionKind.NodeJs };
}

export function resolveImport(
  specifier: string,
  containingFile: string
): string | null {
  const dir = path.dirname(containingFile);
  const options = getCompilerOptions(dir);

  const resolved = ts.resolveModuleName(
    specifier,
    containingFile,
    options,
    ts.sys
  );

  if (resolved.resolvedModule) {
    // Return absolute path to resolved file
    return resolved.resolvedModule.resolvedFileName.replace(/\\/g, '/');
  }
  
  return null;
}
