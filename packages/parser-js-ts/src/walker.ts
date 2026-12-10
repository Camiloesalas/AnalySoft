import * as path from 'path';
import { glob } from 'glob';
import micromatch from 'micromatch';
import { loadGitignoreMatcher, type GitignoreMatcher } from './gitignore';

export const DEFAULT_IGNORE_GLOBS = [
  '**/node_modules/**',
  '**/.git/**',
  '**/dist/**',
  '**/build/**',
  '**/vendor/**',
  '**/target/**',
  '**/obj/**',
  '**/.venv/**',
  '**/venv/**',
  '**/__pycache__/**',
  '**/Pods/**',
  '**/.next/**',
  '**/.turbo/**',
  '**/coverage/**',
  '**/*.test.*',
  '**/*.spec.*',
  '**/*.e2e-spec.*',
  '**/*.stories.*',
  '**/__tests__/**',
  '**/__mocks__/**',
];

export interface ParserOptions {
  projectRoot: string;
  additionalIgnore?: string[];
  extendDefaults?: boolean;
  respectGitignore?: boolean;
  gitignoreMatcher?: GitignoreMatcher;
}

export async function walkProject(options: ParserOptions): Promise<string[]> {
  const {
    projectRoot,
    additionalIgnore = [],
    extendDefaults = true,
    respectGitignore = true,
  } = options;

  const ignoreGlobs = extendDefaults
    ? [...DEFAULT_IGNORE_GLOBS, ...additionalIgnore]
    : additionalIgnore;

  const isGitignored = respectGitignore
    ? (options.gitignoreMatcher ?? loadGitignoreMatcher(projectRoot))
    : () => false;

  const allFiles = await glob('**/*.{ts,tsx,js,jsx,mjs,cjs,php,java,kt,kts,py,go,cs,rb,swift,rs}', {
    cwd: projectRoot,
    absolute: true,
    nodir: true,
    ignore: ignoreGlobs,
  });

  return allFiles.filter((file) => {
    const relative = path.relative(projectRoot, file).replace(/\\/g, '/');
    if (micromatch.isMatch(relative, ignoreGlobs)) return false;
    return !isGitignored(relative, false);
  });
}

const MANIFEST_GLOB =
  '**/{package.json,composer.json,pom.xml,build.gradle,build.gradle.kts,requirements.txt,pyproject.toml,Pipfile,setup.py,manage.py,go.mod,*.csproj,*.sln,Program.cs,Startup.cs,Gemfile,Rakefile,Package.swift,Podfile,Cargo.toml}';

export async function findPackageScopes(
  projectRoot: string,
  gitignoreMatcher?: GitignoreMatcher,
): Promise<string[]> {
  const isGitignored = gitignoreMatcher ?? loadGitignoreMatcher(projectRoot);
  const files = await glob(MANIFEST_GLOB, {
    cwd: projectRoot,
    absolute: true,
    nodir: true,
    ignore: ['**/node_modules/**', '**/.git/**', '**/dist/**', '**/build/**', '**/vendor/**', '**/target/**'],
  });
  return files
    .filter((file) => {
      const relative = path.relative(projectRoot, file).replace(/\\/g, '/');
      return !isGitignored(relative, false);
    })
    .sort()
    .map((f) => f.replace(/\\/g, '/'));
}

export function resolvePackageScope(
  filePath: string,
  packageJsonPaths: string[],
): string | null {
  const dir = path.dirname(filePath).replace(/\\/g, '/');

  let bestMatch: string | null = null;
  let bestLength = -1;

  for (const pkgPath of packageJsonPaths) {
    const pkgDir = path.dirname(pkgPath).replace(/\\/g, '/');
    if ((dir === pkgDir || dir.startsWith(`${pkgDir}/`)) && pkgDir.length > bestLength) {
      bestMatch = pkgPath;
      bestLength = pkgDir.length;
    }
  }

  return bestMatch;
}
