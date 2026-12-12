import * as path from 'path';
import { glob } from 'glob';
import micromatch from 'micromatch';
import { loadGitignoreMatcher, type GitignoreMatcher } from './gitignore';

export const SOURCE_FILE_GLOB =
  '**/*.{ts,tsx,js,jsx,mjs,cjs,php,java,kt,kts,py,go,cs,rb,swift,rs}';

export const DEFAULT_INFRA_IGNORE_GLOBS = [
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
];

export const DEFAULT_TEST_IGNORE_GLOBS = [
  '**/*.test.*',
  '**/*.spec.*',
  '**/*.e2e-spec.*',
  '**/__tests__/**',
  '**/tests/**',
  '**/test/**',
  '**/spec/**',
  '**/e2e/**',
  '**/e2e-*/**',
  '**/e2e_*/**',
  '**/cypress/**',
  '**/playwright/**',
  '**/*_test.go',
  '**/test_*.py',
  '**/*_test.py',
  '**/conftest.py',
  '**/*Test.java',
  '**/*Tests.java',
  '**/*Test.kt',
  '**/*Spec.kt',
  '**/*Test.cs',
  '**/*Tests.cs',
  '**/*Test.php',
  '**/*_spec.rb',
  '**/*_test.rb',
  '**/*Tests.swift',
];

export const DEFAULT_FIXTURE_IGNORE_GLOBS = [
  '**/*.stories.*',
  '**/__mocks__/**',
  '**/mocks/**',
  '**/fixtures/**',
  '**/__fixtures__/**',
  '**/test-fixtures/**',
  '**/testdata/**',
  '**/scenarios/**',
  '**/examples/**',
  '**/example/**',
  '**/samples/**',
  '**/demo/**',
  '**/benches/**',
  '**/benchmarks/**',
  '**/migrations/**',
  '**/migration/**',
];

export const DEFAULT_IGNORE_GLOBS = [
  ...DEFAULT_INFRA_IGNORE_GLOBS,
  ...DEFAULT_TEST_IGNORE_GLOBS,
  ...DEFAULT_FIXTURE_IGNORE_GLOBS,
];

export function isTestFilePath(relativePosixPath: string): boolean {
  const normalized = relativePosixPath.replace(/\\/g, '/');
  return micromatch.isMatch(normalized, DEFAULT_TEST_IGNORE_GLOBS, { dot: true });
}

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

  const allFiles = await glob(SOURCE_FILE_GLOB, {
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

const MAX_TEST_FILES_FOR_DEPENDENTS = 2000;

/**
 * Finds test files (excluding infra/fixtures and .gitignore) so we can track
 * `testDependents` separately from `productionDependents` without adding tests to the graph.
 */
export async function walkTestFiles(options: ParserOptions): Promise<string[]> {
  const {
    projectRoot,
    additionalIgnore = [],
    respectGitignore = true,
  } = options;

  const hardIgnore = [...DEFAULT_INFRA_IGNORE_GLOBS, ...DEFAULT_FIXTURE_IGNORE_GLOBS, ...additionalIgnore];
  const isGitignored = respectGitignore
    ? (options.gitignoreMatcher ?? loadGitignoreMatcher(projectRoot))
    : () => false;

  const candidates = await glob(SOURCE_FILE_GLOB, {
    cwd: projectRoot,
    absolute: true,
    nodir: true,
    ignore: hardIgnore,
  });

  const testFiles: string[] = [];
  for (const file of candidates) {
    if (testFiles.length >= MAX_TEST_FILES_FOR_DEPENDENTS) break;
    const relative = path.relative(projectRoot, file).replace(/\\/g, '/');
    if (micromatch.isMatch(relative, hardIgnore)) continue;
    if (isGitignored(relative, false)) continue;
    if (isTestFilePath(relative)) {
      testFiles.push(file);
    }
  }
  return testFiles;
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
