import * as fs from 'fs';
import * as path from 'path';
import micromatch from 'micromatch';

interface GitignoreRule {
  readonly negated: boolean;
  readonly dirOnly: boolean;
  readonly anchored: boolean;
  readonly pattern: string;
}

export type GitignoreMatcher = (relativePosixPath: string, isDir?: boolean) => boolean;

const MATCH_OPTIONS = { dot: true, bash: false } as const;

function stripUnescapedTrailingSpaces(line: string): string {
  let end = line.length;
  while (end > 0 && line[end - 1] === ' ') {
    if (end >= 2 && line[end - 2] === '\\') {
      return `${line.slice(0, end - 2)} `;
    }
    end--;
  }
  return line.slice(0, end);
}

export function parseGitignoreContent(content: string): GitignoreRule[] {
  const rules: GitignoreRule[] = [];

  for (const rawLine of content.split('\n')) {
    const cleaned = stripUnescapedTrailingSpaces(rawLine.replace(/\r$/, ''));
    if (!cleaned || cleaned.startsWith('#')) continue;

    let pattern = cleaned;
    let negated = false;
    if (pattern.startsWith('!')) {
      negated = true;
      pattern = pattern.slice(1);
    } else if (pattern.startsWith('\\#') || pattern.startsWith('\\!')) {
      pattern = pattern.slice(1);
    }

    if (!pattern) continue;

    let dirOnly = false;
    if (pattern.endsWith('/')) {
      dirOnly = true;
      pattern = pattern.replace(/\/+$/, '');
    }

    if (!pattern) continue;

    const leadingSlash = pattern.startsWith('/');
    if (leadingSlash) {
      pattern = pattern.replace(/^\/+/, '');
    }

    const anchored = leadingSlash || pattern.includes('/');
    rules.push({ negated, dirOnly, anchored, pattern });
  }

  return rules;
}

function getAncestorDirs(normalizedPath: string): string[] {
  const parts = normalizedPath.split('/');
  const ancestors: string[] = [];
  for (let i = 1; i < parts.length; i++) {
    ancestors.push(parts.slice(0, i).join('/'));
  }
  return ancestors;
}

function matchesTarget(target: string, rule: GitignoreRule): boolean {
  if (rule.anchored) {
    return micromatch.isMatch(target, rule.pattern, MATCH_OPTIONS);
  }
  return (
    micromatch.isMatch(target, rule.pattern, MATCH_OPTIONS) ||
    micromatch.isMatch(target, `**/${rule.pattern}`, MATCH_OPTIONS)
  );
}

function ruleMatchesPath(
  normalizedPath: string,
  ancestors: string[],
  isDir: boolean,
  rule: GitignoreRule,
): boolean {
  if (rule.dirOnly) {
    if (isDir && matchesTarget(normalizedPath, rule)) return true;
    return !rule.negated && ancestors.some((dir) => matchesTarget(dir, rule));
  }

  if (matchesTarget(normalizedPath, rule)) return true;
  if (!rule.negated) {
    return ancestors.some((dir) => matchesTarget(dir, rule));
  }
  return false;
}

export function createGitignoreMatcher(rules: readonly GitignoreRule[]): GitignoreMatcher {
  if (rules.length === 0) {
    return () => false;
  }

  return (relativePosixPath: string, isDir = false): boolean => {
    const normalized = relativePosixPath
      .replace(/\\/g, '/')
      .replace(/^\.\/+/, '')
      .replace(/^\/+|\/+$/g, '');

    if (!normalized) return false;

    const ancestors = getAncestorDirs(normalized);
    let ignored = false;

    for (const rule of rules) {
      if (ruleMatchesPath(normalized, ancestors, isDir, rule)) {
        ignored = !rule.negated;
      }
    }

    return ignored;
  };
}

export function loadGitignoreMatcher(projectRoot: string): GitignoreMatcher {
  const gitignorePath = path.join(projectRoot, '.gitignore');
  if (!fs.existsSync(gitignorePath)) {
    return () => false;
  }

  try {
    const content = fs.readFileSync(gitignorePath, 'utf-8');
    return createGitignoreMatcher(parseGitignoreContent(content));
  } catch {
    // Unreadable .gitignore; fall back to default ignore patterns only
    return () => false;
  }
}

