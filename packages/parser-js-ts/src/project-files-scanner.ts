import * as fs from 'fs';
import * as path from 'path';
import type { ProjectFileEntry, ProjectFileKind } from '@analysoft/types';
import { loadGitignoreMatcher, type GitignoreMatcher } from './gitignore';

export const HARD_SKIP_DIRS: ReadonlySet<string> = new Set([
  '.git',
  'node_modules',
  'dist',
  'build',
  '.next',
  '.turbo',
  'coverage',
  'vendor',
  'target',
  'obj',
  '.venv',
  'venv',
  '__pycache__',
  'Pods',
  '.cache',
  '.nuxt',
  '.svelte-kit',
  '.output',
  'out',
]);

export const MAX_PROJECT_FILES_DEFAULT = 5000;

const CODE_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs',
  '.php', '.java', '.kt', '.kts', '.py', '.go',
  '.cs', '.rb', '.swift', '.rs', '.c', '.cc', '.cpp', '.h', '.hpp',
  '.vue', '.svelte', '.astro', '.css', '.scss', '.sass', '.less', '.html', '.htm',
  '.sh', '.bash', '.ps1', '.bat',
]);

const CONFIG_EXTENSIONS = new Set([
  '.json', '.jsonc', '.yml', '.yaml', '.toml', '.ini', '.cfg', '.conf',
  '.lock', '.npmrc', '.nvmrc', '.editorconfig', '.browserslistrc',
]);

const CONFIG_BASENAMES = new Set([
  'dockerfile', '.dockerignore', '.gitignore', '.gitattributes', '.npmignore',
  '.env', '.env.example', '.env.sample', '.env.template',
  'makefile', 'procfile', 'gemfile', 'rakefile', 'podfile',
  'package.json', 'tsconfig.json', 'nest-cli.json', 'turbo.json',
]);

const DOC_EXTENSIONS = new Set(['.md', '.mdx', '.txt', '.rst', '.adoc']);
const DOC_BASENAMES = new Set(['license', 'licence', 'changelog', 'contributing', 'authors', 'notice']);

const DATA_EXTENSIONS = new Set(['.sql', '.prisma', '.graphql', '.gql', '.csv', '.tsv', '.xml', '.proto', '.avro']);

const ASSET_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.svg', '.ico', '.webp', '.avif', '.bmp',
  '.woff', '.woff2', '.ttf', '.otf', '.eot',
  '.mp4', '.webm', '.mp3', '.wav', '.ogg', '.pdf',
]);

const TEST_PATH_RE =
  /(?:^|\/)(?:__tests__|tests?|spec|e2e(?:[-_][^/]*)?|cypress|playwright)\/|\.(?:test|spec|e2e-spec|stories)\.[^/]+$|(?:_test\.go|_spec\.rb|_test\.rb|_test\.py|Test\.java|Tests\.java|Test\.kt|Spec\.kt|Test\.cs|Tests\.cs|Test\.php|Tests\.swift)$|(?:^|\/)(?:test_[^/]+\.py|conftest\.py)$/i;

export function classifyProjectFile(relativePosixPath: string): ProjectFileKind {
  const normalized = relativePosixPath.replace(/\\/g, '/');
  const baseName = path.posix.basename(normalized).toLowerCase();
  const ext = path.posix.extname(baseName);

  if (TEST_PATH_RE.test(normalized)) return 'test';
  if (
    CONFIG_BASENAMES.has(baseName) ||
    baseName.startsWith('dockerfile.') ||
    baseName.startsWith('.env.') ||
    baseName.startsWith('.eslintrc') ||
    baseName.startsWith('.prettierrc') ||
    baseName.includes('.config.') ||
    CONFIG_EXTENSIONS.has(ext)
  ) {
    return 'config';
  }
  if (DOC_BASENAMES.has(baseName) || DOC_EXTENSIONS.has(ext)) return 'doc';
  if (DATA_EXTENSIONS.has(ext)) return 'data';
  if (ASSET_EXTENSIONS.has(ext)) return 'asset';
  if (CODE_EXTENSIONS.has(ext)) return 'code';
  return 'other';
}

export interface ScanProjectFilesOptions {
  respectGitignore?: boolean;
  maxFiles?: number;
  gitignoreMatcher?: GitignoreMatcher;
}

/**
 * Breadth-first workspace file scan mirroring the IDE directory explorer.
 * Always skips heavy build/VCS directories and respects `.gitignore` by default.
 */
export function scanProjectFiles(
  projectRoot: string,
  options: ScanProjectFilesOptions = {},
): ProjectFileEntry[] {
  const respectGitignore = options.respectGitignore ?? true;
  const maxFiles = options.maxFiles ?? MAX_PROJECT_FILES_DEFAULT;
  const isGitignored = respectGitignore
    ? (options.gitignoreMatcher ?? loadGitignoreMatcher(projectRoot))
    : () => false;

  const collected: ProjectFileEntry[] = [];
  const queue: string[] = [''];

  while (queue.length > 0 && collected.length < maxFiles) {
    const relDir = queue.shift()!;
    const absDir = relDir ? path.join(projectRoot, relDir) : projectRoot;

    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(absDir, { withFileTypes: true });
    } catch {
      // Unreadable subdirectory; continue scanning the rest of the workspace
      continue;
    }

    entries.sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      if (collected.length >= maxFiles) break;
      if (entry.isSymbolicLink()) continue;

      const relPosix = relDir ? `${relDir}/${entry.name}` : entry.name;

      if (entry.isDirectory()) {
        if (HARD_SKIP_DIRS.has(entry.name)) continue;
        if (isGitignored(relPosix, true)) continue;
        queue.push(relPosix);
      } else if (entry.isFile()) {
        if (isGitignored(relPosix, false)) continue;
        collected.push({
          path: relPosix,
          kind: classifyProjectFile(relPosix),
        });
      }
    }
  }

  return collected.sort((a, b) => a.path.localeCompare(b.path));
}

