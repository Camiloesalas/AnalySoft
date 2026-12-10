import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
  classifyProjectFile,
  createGitignoreMatcher,
  parseGitignoreContent,
  parseProject,
  scanProjectFiles,
} from '@analysoft/parser-js-ts';

function writeFixtureFile(root: string, relPath: string, content = ''): void {
  const fullPath = path.join(root, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, 'utf-8');
}

describe('gitignore matcher and IDE project structure scanner', () => {
  it('parses .gitignore rules including directories, anchored patterns, and negations', () => {
    const rules = parseGitignoreContent(
      [
        '# comment',
        'ECC/',
        '.agents/',
        '.env*',
        '!.env.example',
        'docs/*.docx',
        '*.log',
      ].join('\n'),
    );
    const isIgnored = createGitignoreMatcher(rules);

    expect(isIgnored('ECC', true)).toBe(true);
    expect(isIgnored('ECC/scripts/helper.js', false)).toBe(true);
    expect(isIgnored('.agents/skills/test.md', false)).toBe(true);
    expect(isIgnored('.env', false)).toBe(true);
    expect(isIgnored('apps/web/.env.local', false)).toBe(true);
    expect(isIgnored('.env.example', false)).toBe(false);
    expect(isIgnored('apps/web/.env.example', false)).toBe(false);
    expect(isIgnored('docs/spec.docx', false)).toBe(true);
    expect(isIgnored('docs/guide.md', false)).toBe(false);
    expect(isIgnored('logs/error.log', false)).toBe(true);
  });

  it('classifies non-code workspace files into semantic categories', () => {
    expect(classifyProjectFile('Dockerfile')).toBe('config');
    expect(classifyProjectFile('.env.example')).toBe('config');
    expect(classifyProjectFile('docker-compose.yml')).toBe('config');
    expect(classifyProjectFile('README.md')).toBe('doc');
    expect(classifyProjectFile('supabase/migrations/001_init.sql')).toBe('data');
    expect(classifyProjectFile('public/logo.png')).toBe('asset');
    expect(classifyProjectFile('test/app.e2e-spec.ts')).toBe('test');
    expect(classifyProjectFile('src/main.ts')).toBe('code');
  });

  it('mirrors IDE folders and files while respecting .gitignore in both tree and code graph', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'analysoft-structure-'));
    try {
      writeFixtureFile(tmpRoot, '.gitignore', '.agents/\necc/\ndist/\n.env\n');
      writeFixtureFile(tmpRoot, '.github/workflows/ci.yml', 'name: CI\n');
      writeFixtureFile(tmpRoot, 'docs/architecture.md', '# Arch\n');
      writeFixtureFile(tmpRoot, 'public/favicon.ico', 'icon');
      writeFixtureFile(tmpRoot, 'supabase/migrations/001.sql', 'SELECT 1;');
      writeFixtureFile(tmpRoot, 'test/app.e2e-spec.ts', 'export const ok = true;\n');
      writeFixtureFile(tmpRoot, 'src/main.ts', 'export const port = 3000;\n');
      writeFixtureFile(tmpRoot, 'Dockerfile', 'FROM node:20\n');
      writeFixtureFile(tmpRoot, 'package.json', '{"name":"demo-backend"}');
      writeFixtureFile(tmpRoot, '.env.example', 'PORT=3000\n');
      writeFixtureFile(tmpRoot, 'README.md', '# Demo\n');

      // Ignored / heavy directories that must NOT pollute the structure or graph
      writeFixtureFile(tmpRoot, '.env', 'SECRET=123\n');
      writeFixtureFile(tmpRoot, '.agents/helper.ts', 'export const ignored = 1;\n');
      writeFixtureFile(tmpRoot, 'ecc/script.js', 'module.exports = 1;\n');
      writeFixtureFile(tmpRoot, 'dist/main.js', 'console.log(1);\n');
      writeFixtureFile(tmpRoot, 'node_modules/pkg/index.js', 'module.exports = 2;\n');

      const result = await parseProject({ projectRoot: tmpRoot });

      // Code graph only contains src/main.ts (not ecc, .agents, dist, node_modules, or test specs)
      expect(result.nodes.map((n) => n.id)).toEqual(['src/main.ts']);

      // Project files mirror the IDE structure cleanly
      const paths = result.projectFiles.map((f) => f.path);
      expect(paths).toContain('.github/workflows/ci.yml');
      expect(paths).toContain('docs/architecture.md');
      expect(paths).toContain('public/favicon.ico');
      expect(paths).toContain('supabase/migrations/001.sql');
      expect(paths).toContain('test/app.e2e-spec.ts');
      expect(paths).toContain('src/main.ts');
      expect(paths).toContain('Dockerfile');
      expect(paths).toContain('package.json');
      expect(paths).toContain('.env.example');
      expect(paths).toContain('README.md');

      expect(paths).not.toContain('.env');
      expect(paths).not.toContain('.agents/helper.ts');
      expect(paths).not.toContain('ecc/script.js');
      expect(paths).not.toContain('dist/main.js');
      expect(paths).not.toContain('node_modules/pkg/index.js');
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('uses breadth-first traversal so root files remain visible when hitting maxFiles cap', () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'analysoft-bfs-'));
    try {
      writeFixtureFile(tmpRoot, 'README.md', '# Root');
      writeFixtureFile(tmpRoot, 'package.json', '{}');
      for (let i = 0; i < 10; i++) {
        writeFixtureFile(tmpRoot, `aaa-deep/sub/file-${i}.txt`, 'x');
      }

      const files = scanProjectFiles(tmpRoot, { maxFiles: 4 });
      const paths = files.map((f) => f.path);
      expect(paths).toContain('README.md');
      expect(paths).toContain('package.json');
      expect(files.length).toBe(4);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});

