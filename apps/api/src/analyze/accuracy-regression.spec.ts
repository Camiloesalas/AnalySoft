import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
  calculateHealthScore,
  detectArchitecture,
  isGodObjectNode,
} from '@analysoft/core';
import { parseProject } from '@analysoft/parser-js-ts';
import { detectGraphCycles } from './helpers/cycle-detector';
import { FrameworkDetectorService } from './framework-detector.service';

function writeFile(root: string, relPath: string, content: string): void {
  const full = path.join(root, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf-8');
}

describe('Analysis & scoring accuracy regressions (P0 / P1 / P2)', () => {
  it('scores a ~200 LOC file with 18 clean functions (CC <= 8 each) as Healthy with 0 CC penalty', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'analysoft-p0-cc-'));
    try {
      const fnBlocks: string[] = [];
      for (let i = 0; i < 18; i++) {
        fnBlocks.push(
          [
            `export function computeRule${i}(value: number, flag: boolean): number {`,
            `  if (value < 0) return 0;`,
            `  if (flag && value > 10) return value * 2;`,
            `  if (value === ${i}) return value + 1;`,
            `  for (let k = 0; k < 2; k++) {`,
            `    if (k === 1) value += 1;`,
            `  }`,
            `  return value;`,
            `}`,
            '',
          ].join('\n'),
        );
      }
      const source = fnBlocks.join('\n');
      writeFile(tmpRoot, 'package.json', '{"name":"clean-fns"}');
      writeFile(tmpRoot, 'src/rules.ts', source);

      const result = await parseProject({ projectRoot: tmpRoot });
      const node = result.nodes.find((n) => n.id === 'src/rules.ts');
      expect(node).toBeDefined();
      expect(node!.loc).toBeGreaterThanOrEqual(170);
      expect(node!.metrics.functionCount).toBe(18);
      expect(node!.metrics.maxFunctionCC).toBeLessThanOrEqual(8);
      expect(node!.metrics.highComplexityFunctionsCount).toBe(0);
      expect(node!.metrics.totalFileCC).toBeGreaterThanOrEqual(50);

      const score = calculateHealthScore(node!);
      expect(score).toBe(100);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('excludes Rust #[cfg(test)] from LOC/CC, fixes use super::*; leaks, and deduplicates 20 crate:: refs across 4 files to productionDependents === 4', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'analysoft-p0-rust-'));
    try {
      writeFile(tmpRoot, 'Cargo.toml', '[package]\nname = "demo-cli"\nversion = "0.1.0"\n');

      const prodLines = [
        'pub struct Notification { pub title: String }',
        ...Array.from({ length: 12 }, (_, i) => [
          `pub fn format_msg_${i}(input: &str, urgent: bool) -> String {`,
          '    if urgent && !input.is_empty() {',
          '        return format!("URGENT: {}", input);',
          '    }',
          '    input.to_string()',
          '}',
        ].join('\n')),
      ].join('\n');

      const testBlock = [
        '#[cfg(test)]',
        'mod tests {',
        '    use super::*;',
        ...Array.from({ length: 50 }, (_, i) => [
          `    #[test]`,
          `    fn test_case_${i}() {`,
          `        if true && (${i} > 0) {`,
          `            assert_eq!(format_msg_0("ok", false), "ok");`,
          `        }`,
          `    }`,
        ].join('\n')),
        '}',
      ].join('\n');

      writeFile(tmpRoot, 'src/notifications.rs', `${prodLines}\n\n${testBlock}\n`);
      writeFile(tmpRoot, 'src/email_notifications.rs', 'pub fn send_email() {}\n');

      for (let i = 1; i <= 4; i++) {
        // Each of the 4 files makes 5 crate::notifications::... references (20 total references)
        const callerSrc = [
          'use crate::notifications::{Notification, format_msg_0, format_msg_1};',
          `pub fn run_${i}() {`,
          '    let _a = crate::notifications::format_msg_0("a", true);',
          '    let _b = crate::notifications::format_msg_1("b", false);',
          '    let _c = crate::notifications::format_msg_2("c", true);',
          '    let _d = crate::notifications::format_msg_3("d", false);',
          '    let _e = crate::notifications::format_msg_4("e", true);',
          '}',
          '#[cfg(test)]',
          'mod tests {',
          '    use super::*;',
          '    #[test] fn ok() { assert!(true); }',
          '}',
        ].join('\n');
        writeFile(tmpRoot, `src/cli/cmd_${i}.rs`, callerSrc);
      }

      const result = await parseProject({ projectRoot: tmpRoot });
      detectGraphCycles(result.nodes, result.edges);

      const notif = result.nodes.find((n) => n.id === 'src/notifications.rs');
      const emailNotif = result.nodes.find((n) => n.id === 'src/email_notifications.rs');

      expect(notif).toBeDefined();
      expect(emailNotif).toBeDefined();

      // Inline #[cfg(test)] excluded from production LOC & CC
      expect(notif!.loc).toBeLessThan(120);
      expect(notif!.testLoc).toBeGreaterThan(200);
      expect(notif!.metrics.maxFunctionCC).toBeLessThanOrEqual(5);

      // 20 references from 4 files deduplicated to 4 unique production dependents
      expect(notif!.metrics.productionDependents).toBe(4);
      expect(notif!.metrics.fanIn).toBe(4);
      expect(isGodObjectNode(notif!)).toBe(false);
      expect(calculateHealthScore(notif!)).toBeGreaterThanOrEqual(80);

      // No basename/endsWith collision onto email_notifications.rs and no use super::*; leak
      expect(emailNotif!.metrics.productionDependents).toBe(0);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('does not treat Rust `pub mod <child>;` declarations as dependency edges (no false cycle with `use super::Type`)', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'analysoft-rust-mod-tree-'));
    try {
      writeFile(tmpRoot, 'Cargo.toml', '[package]\nname = "session-crate"\nversion = "0.1.0"\n');
      writeFile(
        tmpRoot,
        'src/session/mod.rs',
        [
          'pub mod runtime;',
          'pub struct SessionState {',
          '    pub id: u64,',
          '}',
        ].join('\n'),
      );
      writeFile(
        tmpRoot,
        'src/session/runtime.rs',
        [
          'use super::SessionState;',
          'pub fn start(state: &SessionState) -> u64 {',
          '    state.id',
          '}',
        ].join('\n'),
      );

      const result = await parseProject({ projectRoot: tmpRoot });
      detectGraphCycles(result.nodes, result.edges);

      const modNode = result.nodes.find((n) => n.id === 'src/session/mod.rs');
      const runtimeNode = result.nodes.find((n) => n.id === 'src/session/runtime.rs');

      expect(modNode).toBeDefined();
      expect(runtimeNode).toBeDefined();

      // Only child -> parent edge exists; `pub mod runtime;` does NOT create parent -> child edge
      expect(result.edges).toHaveLength(1);
      expect(result.edges[0].source).toBe('src/session/runtime.rs');
      expect(result.edges[0].target).toBe('src/session/mod.rs');
      expect(result.edges[0].isCircular).toBe(false);
      expect(modNode!.metrics.cycleLength).toBe(1);
      expect(runtimeNode!.metrics.cycleLength).toBe(1);
      expect(calculateHealthScore(modNode!)).toBe(100);
      expect(calculateHealthScore(runtimeNode!)).toBe(100);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('separates 20 testDependents from 3 productionDependents and excludes fixtures/scenarios from production nodes', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'analysoft-p0-deps-'));
    try {
      writeFile(tmpRoot, 'package.json', '{"name":"shared-lib"}');
      const helperBody = [
        ...Array.from({ length: 45 }, (_, i) => [
          `export function helper${i}(x: number): number {`,
          `  if (x > ${i}) return x + 1;`,
          `  return x;`,
          `}`,
          '',
          '',
          '',
        ].join('\n')),
      ].join('\n');
      writeFile(tmpRoot, 'src/lib/helpers.ts', helperBody);

      for (let i = 1; i <= 3; i++) {
        writeFile(
          tmpRoot,
          `src/cli/feature_${i}.ts`,
          `import { helper0, helper1 } from '../lib/helpers';\nexport const v${i} = helper0(${i}) + helper1(${i});\n`,
        );
      }

      for (let i = 1; i <= 20; i++) {
        writeFile(
          tmpRoot,
          `tests/helpers_${i}.test.ts`,
          `import { helper0 } from '../src/lib/helpers';\nexport const t = helper0(${i});\n`,
        );
      }

      // Fixtures & scenarios must NOT become production graph nodes
      writeFile(tmpRoot, 'fixtures/mock-data.ts', `import { helper0 } from '../src/lib/helpers';\nexport const f = helper0(1);\n`);
      writeFile(tmpRoot, 'scenarios/eval-run.ts', `import { helper0 } from '../src/lib/helpers';\nexport const s = helper0(2);\n`);

      const result = await parseProject({ projectRoot: tmpRoot });
      const nodeIds = result.nodes.map((n) => n.id);
      expect(nodeIds).not.toContain('fixtures/mock-data.ts');
      expect(nodeIds).not.toContain('scenarios/eval-run.ts');

      const helpers = result.nodes.find((n) => n.id === 'src/lib/helpers.ts');
      expect(helpers).toBeDefined();
      expect(helpers!.loc).toBeGreaterThan(300);
      expect(helpers!.metrics.productionDependents).toBe(3);
      expect(helpers!.metrics.fanIn).toBe(3);
      expect(helpers!.metrics.testDependents).toBe(20);
      expect(isGodObjectNode(helpers!)).toBe(false);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('preserves circular dependency detection including lazy require() inside functions', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'analysoft-lazy-cycle-'));
    try {
      writeFile(tmpRoot, 'package.json', '{"name":"lazy-cycle"}');
      writeFile(
        tmpRoot,
        'src/a.js',
        `const b = require('./b');\nmodule.exports = { runA: () => b.runB() };\n`,
      );
      writeFile(
        tmpRoot,
        'src/b.js',
        `function runB() { const a = require('./a'); return a; }\nmodule.exports = { runB };\n`,
      );

      const result = await parseProject({ projectRoot: tmpRoot });
      detectGraphCycles(result.nodes, result.edges);

      const nodeA = result.nodes.find((n) => n.id === 'src/a.js');
      const nodeB = result.nodes.find((n) => n.id === 'src/b.js');
      expect(nodeA?.metrics.cycleLength).toBe(2);
      expect(nodeB?.metrics.cycleLength).toBe(2);
      expect(result.edges.every((e) => e.isCircular)).toBe(true);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('classifies non-web CLI, TUI, scripts/lib, and Rust modules instead of leaving them unclassified', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'analysoft-p2-nonweb-'));
    try {
      writeFile(tmpRoot, 'package.json', '{"name":"devtools-cli"}');
      writeFile(tmpRoot, 'Cargo.toml', '[package]\nname = "devtools-tui"\nversion = "0.1.0"\n');
      writeFile(tmpRoot, 'src/cli/index.ts', 'export function runCli() { return 1; }\n');
      writeFile(tmpRoot, 'src/tui/dashboard.rs', 'pub fn render() {}\n');
      writeFile(tmpRoot, 'scripts/lib/formatter.js', 'module.exports = { fmt: (s) => s };\n');
      writeFile(tmpRoot, 'src/adapters/disk.ts', 'export function readDisk() { return ""; }\n');
      writeFile(tmpRoot, 'src/core/model.ts', 'export interface Model { id: string }\n');

      const result = await parseProject({ projectRoot: tmpRoot });
      const detector = new FrameworkDetectorService();
      detector.detectFrameworks(result.nodes, result.packageJsonPaths);

      const byId = new Map(result.nodes.map((n) => [n.id, n]));
      expect(byId.get('src/cli/index.ts')?.frameworkRole).toBe('cli');
      expect(byId.get('src/tui/dashboard.rs')?.frameworkRole).toBe('tui');
      expect(byId.get('scripts/lib/formatter.js')?.frameworkRole).toBe('util');
      expect(byId.get('src/adapters/disk.ts')?.frameworkRole).toBe('adapter');
      expect(byId.get('src/core/model.ts')?.frameworkRole).toBe('entity');

      const arch = detectArchitecture(result.nodes, result.edges, result.packageJsonPaths);
      expect(arch.pattern).not.toBe('spaghetti');
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('marks TypeScript import type and pure-type file imports as type-import and excludes them from runtime circular cycles', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'analysoft-type-cycles-'));
    try {
      writeFile(tmpRoot, 'package.json', '{"name":"type-cycle-test"}');
      // decorators.ts uses `import type` to database.ts
      writeFile(
        tmpRoot,
        'src/decorators.ts',
        [
          `import type { DbHandle } from './database';`,
          `export function Tracked(_handle?: DbHandle) { return true; }`,
        ].join('\n'),
      );
      // database.ts uses `import type` to types.ts and runtime import to decorators.ts
      writeFile(
        tmpRoot,
        'src/database.ts',
        [
          `import type { UserMeta } from './types';`,
          `import { Tracked } from './decorators';`,
          `export class DbHandle { run(_m?: UserMeta) { return Tracked(); } }`,
        ].join('\n'),
      );
      // types.ts is a pure-type file importing from database.ts without `type` keyword (elided by tsc)
      writeFile(
        tmpRoot,
        'src/types.ts',
        [
          `import { DbHandle } from './database';`,
          `export type UserMeta = { handle?: DbHandle; id: string };`,
        ].join('\n'),
      );
      // Database migration file must be excluded from production scoring by default
      writeFile(
        tmpRoot,
        'src/schema/migrations/1700000000000-Init.ts',
        `export function up() { return 'ok'; }\n`,
      );

      const result = await parseProject({ projectRoot: tmpRoot });
      detectGraphCycles(result.nodes, result.edges);

      const nodeIds = result.nodes.map((n) => n.id);
      expect(nodeIds).not.toContain('src/schema/migrations/1700000000000-Init.ts');

      const decToDb = result.edges.find(
        (e) => e.source === 'src/decorators.ts' && e.target === 'src/database.ts',
      );
      const dbToTypes = result.edges.find(
        (e) => e.source === 'src/database.ts' && e.target === 'src/types.ts',
      );
      const typesToDb = result.edges.find(
        (e) => e.source === 'src/types.ts' && e.target === 'src/database.ts',
      );
      const dbToDec = result.edges.find(
        (e) => e.source === 'src/database.ts' && e.target === 'src/decorators.ts',
      );

      expect(decToDb?.type).toBe('type-import');
      expect(dbToTypes?.type).toBe('type-import');
      expect(typesToDb?.type).toBe('type-import');
      expect(dbToDec?.type).toBe('import');

      // Zero runtime cycles!
      expect(result.edges.some((e) => e.isCircular)).toBe(false);
      for (const n of result.nodes) {
        expect(n.metrics.cycleLength).toBe(1);
        expect(calculateHealthScore(n)).toBe(100);
      }
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('elides TypeScript imports used only in type positions without `import type`, while preserving decorated NestJS DI constructor imports', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'analysoft-ts-elision-'));
    try {
      writeFile(tmpRoot, 'package.json', '{"name":"ts-elision-test"}');
      // email.repository.ts imports welcome.email.tsx at runtime AND exports a Props type
      writeFile(
        tmpRoot,
        'src/repositories/email.repository.ts',
        [
          `import { WelcomeEmail } from '../emails/welcome.email';`,
          `export interface WelcomeEmailProps { username: string; }`,
          `export function renderWelcome(username: string) { return WelcomeEmail({ username }); }`,
        ].join('\n'),
      );
      // welcome.email.tsx imports WelcomeEmailProps WITHOUT `import type` — only used in type position!
      writeFile(
        tmpRoot,
        'src/emails/welcome.email.tsx',
        [
          `import { WelcomeEmailProps } from '../repositories/email.repository';`,
          `export const WelcomeEmail = ({ username }: WelcomeEmailProps) => username;`,
        ].join('\n'),
      );
      // Decorated NestJS controller injects AlbumService ONLY via constructor parameter type -> MUST stay runtime 'import'
      writeFile(
        tmpRoot,
        'src/services/album.service.ts',
        `export class AlbumService { list() { return []; } }\n`,
      );
      writeFile(
        tmpRoot,
        'src/controllers/album.controller.ts',
        [
          `import { AlbumService } from '../services/album.service';`,
          `function Controller(_p: string) { return (_t: unknown) => {}; }`,
          `@Controller('albums')`,
          `export class AlbumController {`,
          `  constructor(private readonly service: AlbumService) {}`,
          `  getAll() { return this.service.list(); }`,
          `}`,
        ].join('\n'),
      );
      // e2e-* utility package must be excluded from production nodes by default
      writeFile(
        tmpRoot,
        'packages/e2e-auth-server/auth-server.ts',
        `export const port = 9999;\n`,
      );
      // Decorated method param (sibling decorator in Tree-sitter) & @Inject property DI stay runtime 'import'
      writeFile(tmpRoot, 'src/dtos/create-album.dto.ts', `export class CreateAlbumDto {}\n`);
      writeFile(tmpRoot, 'src/repositories/album.repo.ts', `export class AlbumRepo {}\n`);
      writeFile(
        tmpRoot,
        'src/controllers/decorated-di.controller.ts',
        [
          `import { CreateAlbumDto } from '../dtos/create-album.dto';`,
          `import { AlbumRepo } from '../repositories/album.repo';`,
          `function Post() { return (_t: unknown, _k: string) => {}; }`,
          `function Inject() { return (_t: unknown, _k: string) => {}; }`,
          `export abstract class BaseController {`,
          `  @Inject() private repo!: AlbumRepo;`,
          `  @Post() create(dto: CreateAlbumDto) { return [this.repo, dto]; }`,
          `}`,
        ].join('\n'),
      );
      // Non-ambient `export namespace` keeps runtime import; bare side-effect import in pure-type file stays runtime 'import'
      writeFile(tmpRoot, 'src/lib/helper.ts', `export function helper() { return 1; }\n`);
      writeFile(
        tmpRoot,
        'src/lib/ns.ts',
        `import { helper } from './helper';\nexport namespace Utils { export const v = helper(); }\n`,
      );
      writeFile(tmpRoot, 'src/lib/polyfill.ts', `export const loaded = true;\n`);
      writeFile(
        tmpRoot,
        'src/lib/types-with-side-effect.ts',
        `import './polyfill';\nexport type LazyRef = import('./helper').default;\nexport interface Marker { ok: boolean; }\n`,
      );

      const result = await parseProject({ projectRoot: tmpRoot });
      detectGraphCycles(result.nodes, result.edges);

      expect(result.nodes.map((n) => n.id)).not.toContain('packages/e2e-auth-server/auth-server.ts');

      const findEdge = (source: string, target: string) =>
        result.edges.find((e) => e.source === source && e.target === target);

      expect(findEdge('src/emails/welcome.email.tsx', 'src/repositories/email.repository.ts')?.type).toBe('type-import');
      expect(findEdge('src/repositories/email.repository.ts', 'src/emails/welcome.email.tsx')?.type).toBe('import');
      expect(findEdge('src/controllers/album.controller.ts', 'src/services/album.service.ts')?.type).toBe('import');
      expect(findEdge('src/controllers/decorated-di.controller.ts', 'src/dtos/create-album.dto.ts')?.type).toBe('import');
      expect(findEdge('src/controllers/decorated-di.controller.ts', 'src/repositories/album.repo.ts')?.type).toBe('import');
      expect(findEdge('src/lib/ns.ts', 'src/lib/helper.ts')?.type).toBe('import');
      expect(findEdge('src/lib/types-with-side-effect.ts', 'src/lib/polyfill.ts')?.type).toBe('import');
      expect(findEdge('src/lib/types-with-side-effect.ts', 'src/lib/helper.ts')?.type).toBe('type-import');
      expect(result.edges.some((e) => e.isCircular)).toBe(false);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('does not count Swift enum case declarations (raw or associated values) as switch branches, while counting switch where == cases', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'analysoft-swift-enum-'));
    try {
      const enumLines = [
        'import Foundation',
        'enum StoreKey: Int {',
        ...Array.from({ length: 40 }, (_, i) => `  case _key_${i} = ${i}`),
        '}',
        'enum Action {',
        '  case setUser(id: String, tab: Int) // note: user route',
        '  case logout',
        '}',
      ].join('\n');
      writeFile(tmpRoot, 'Sources/Constants.swift', enumLines);
      writeFile(
        tmpRoot,
        'Sources/Router.swift',
        [
          'func route(_ x: Int) -> String {',
          '  switch x {',
          '  case 0:',
          '    return "zero"',
          '  case let v where v == 1:',
          '    return "one"',
          '  case let v where v >= 2:',
          '    return "many"',
          '  default:',
          '    return "other"',
          '  }',
          '}',
        ].join('\n'),
      );

      const result = await parseProject({ projectRoot: tmpRoot });
      const constants = result.nodes.find((n) => n.id === 'Sources/Constants.swift');
      const router = result.nodes.find((n) => n.id === 'Sources/Router.swift');

      expect(constants).toBeDefined();
      expect(constants!.metrics.totalFileCC).toBe(1);
      expect(calculateHealthScore(constants!)).toBe(100);

      expect(router).toBeDefined();
      // 1 base + 3 switch case arms (`case 0:`, `case let v where v == 1:`, `case let v where v >= 2:`) = 4
      expect(router!.metrics.totalFileCC).toBe(4);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});

