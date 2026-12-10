import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { extractAsarArchive } from '../src/adapters/asar-extractor';
import { dotnetIlspyAdapter } from '../src/adapters/dotnet-adapter';
import { inspectBinary } from '../src/inspect-binary';
import { estimateReadabilityScore } from '../src/readability';
import { buildSyntheticAsar, buildSyntheticPe } from './fixtures';

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'analysoft-bin-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const d = tempDirs.pop()!;
    await fs.rm(d, { recursive: true, force: true });
  }
});

describe('asar-extractor, readability, and inspectBinary', () => {
  it('extracts valid ASAR files and blocks path traversal entries', async () => {
    const base = await makeTempDir();
    const asarPath = path.join(base, 'app.asar');
    const outDir = path.join(base, 'out');

    const asarBuf = buildSyntheticAsar({
      'main.js': 'export class OrderService { processPayment() { return true; } }\n',
      '../escape.js': 'evil()',
    });
    await fs.writeFile(asarPath, asarBuf);

    const res = await extractAsarArchive(asarPath, outDir);
    expect(res.extractedFilesCount).toBe(1);

    const extracted = await fs.readFile(path.join(outDir, 'main.js'), 'utf-8');
    expect(extracted).toContain('OrderService');
    await expect(fs.access(path.join(base, 'escape.js'))).rejects.toThrow();

    const readability = await estimateReadabilityScore(outDir);
    expect(readability).toBe(100);
  });

  it('rejects inspectBinary when ownershipConfirmed is false', async () => {
    const base = await makeTempDir();
    await expect(
      inspectBinary({
        binaryPath: path.join(base, 'app.asar'),
        mode: 'audit',
        outputDir: path.join(base, 'out'),
        ownershipConfirmed: false,
      }),
    ).rejects.toThrow(/titularidad/);
  });

  it('runs end-to-end Electron ASAR audit and writes analysoft-binary-audit.json', async () => {
    const base = await makeTempDir();
    const asarPath = path.join(base, 'app.asar');
    const outDir = path.join(base, 'extracted');

    const asarBuf = buildSyntheticAsar({
      'index.js': 'class UserController {}\nclass AuthService {}\n',
      'config.js': 'const url = "http://localhost:3001/api";\n',
    });
    await fs.writeFile(asarPath, asarBuf);

    const report = await inspectBinary({
      binaryPath: asarPath,
      mode: 'audit',
      outputDir: outDir,
      ownershipConfirmed: true,
    });

    expect(report.technology).toBe('electron');
    expect(report.extraction.succeeded).toBe(true);
    expect(report.extraction.extractedFilesCount).toBe(2);
    expect(report.readabilityScore).toBe(100);
    expect(report.clonabilityRiskScore).toBeGreaterThanOrEqual(75);
    await expect(fs.access(path.join(outDir, 'analysoft-binary-audit.json'))).resolves.toBeUndefined();
  });

  it('handles native PE binaries without adapter and dotnet adapter gracefully', async () => {
    const base = await makeTempDir();
    const nativePath = path.join(base, 'native.exe');
    await fs.writeFile(nativePath, buildSyntheticPe({ hasClr: false }));

    const nativeReport = await inspectBinary({
      binaryPath: nativePath,
      mode: 'audit',
      outputDir: path.join(base, 'out-native'),
      ownershipConfirmed: true,
    });
    expect(nativeReport.technology).toBe('native');
    expect(nativeReport.extraction.attempted).toBe(false);
    expect(nativeReport.averageEntropy).toBeGreaterThan(0);

    expect(dotnetIlspyAdapter.supports('dotnet', null)).toBe(true);
    expect(dotnetIlspyAdapter.supports('native', null)).toBe(false);
    const dotnetOut = await dotnetIlspyAdapter.extract({
      binaryPath: nativePath,
      asarPath: null,
      outputDir: path.join(base, 'out-dotnet'),
    });
    expect(dotnetOut.attempted).toBe(true);
    expect(dotnetOut.notes.length).toBeGreaterThan(0);
  });
});
