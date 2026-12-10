import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { describe, expect, it } from 'vitest';
import type { BinaryAuditReport } from '@analysoft/types';
import { buildNativeBinaryGraph } from '../src/native-graph-builder';
import { summarizeCapabilities } from '../src/native-capabilities';
import { sanitizeFileName, writeSafeFile } from '../src/native-workspace-folders';
import { materializeBinaryWorkspace } from '../src/workspace-materializer';

function makeBaseReport(overrides: Partial<BinaryAuditReport> = {}): BinaryAuditReport {
  return {
    fileName: 'SampleNative.exe',
    fileSizeBytes: 1_570_000,
    analyzedAt: '2026-12-06T23:45:00.000Z',
    mode: 'recover',
    technology: 'native',
    technologyLabel: 'Nativo (C / C++ / Delphi)',
    technologySignals: ['Ejecutable PE válido'],
    packerDetected: null,
    isSigned: false,
    is64Bit: false,
    pdbPath: null,
    sections: [
      {
        name: '.text',
        virtualSize: 4096,
        rawSize: 4096,
        entropy: 6.1,
        isExecutable: true,
        isHighEntropy: false,
      },
      {
        name: '.rsrc',
        virtualSize: 2048,
        rawSize: 2048,
        entropy: 7.5,
        isExecutable: false,
        isHighEntropy: true,
      },
    ],
    averageEntropy: 6.8,
    imports: [
      { dll: 'WS2_32.dll', functions: ['WSAStartup', 'connect'], category: 'network' },
      { dll: 'USER32.dll', functions: [], category: 'ui' },
    ],
    capabilities: summarizeCapabilities(['network', 'ui']),
    stringsSampleCount: 25,
    findings: [],
    readabilityScore: null,
    clonabilityRiskScore: 27,
    riskLevel: 'low',
    recommendations: [
      { id: 'sign-binary', priority: 'low', title: 'Firmar', detail: 'Firma Authenticode.' },
    ],
    extraction: {
      attempted: false,
      succeeded: false,
      adapter: null,
      toolUsed: null,
      extractedFilesCount: 0,
      outputPath: null,
      confidence: 'none',
      notes: [],
    },
    ...overrides,
  };
}

describe('materializeBinaryWorkspace', () => {
  it('creates bin/, sections/, capabilities/, imports/, findings/, and README.md for native binaries', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'analysoft-ws-mat-'));
    try {
      const report = makeBaseReport({
        is64Bit: true,
        isSigned: true,
        packerDetected: 'UPX',
        pdbPath: 'C:\\build\\SampleNative.pdb',
      });

      const graph = buildNativeBinaryGraph(report);
      const { generatedDocsCount } = await materializeBinaryWorkspace(dir, report, graph);
      expect(generatedDocsCount).toBeGreaterThanOrEqual(8);

      await expect(fs.access(path.join(dir, 'README.md'))).resolves.toBeUndefined();
      await expect(fs.access(path.join(dir, 'findings', 'secrets-and-urls.md'))).resolves.toBeUndefined();
      await expect(fs.access(path.join(dir, 'bin', 'SampleNative.exe.md'))).resolves.toBeUndefined();
      await expect(fs.access(path.join(dir, 'sections', '.text.md'))).resolves.toBeUndefined();
      await expect(fs.access(path.join(dir, 'sections', '.rsrc.md'))).resolves.toBeUndefined();
      await expect(fs.access(path.join(dir, 'capabilities', 'network.md'))).resolves.toBeUndefined();
      await expect(fs.access(path.join(dir, 'imports', 'WS2_32.dll.md'))).resolves.toBeUndefined();
      await expect(fs.access(path.join(dir, 'imports', 'USER32.dll.md'))).resolves.toBeUndefined();

      const user32Content = await fs.readFile(path.join(dir, 'imports', 'USER32.dll.md'), 'utf-8');
      expect(user32Content).toContain('Solo ordinales o sin nombres');
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('writes README.md and findings/ without native folders when source extraction succeeded', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'analysoft-ws-src-'));
    try {
      const report = makeBaseReport({
        technology: 'electron',
        technologyLabel: 'Electron / ASAR',
        findings: [
          {
            kind: 'internal-url',
            severity: 'medium',
            label: 'URL interna expuesta',
            preview: 'https://api.example.com',
          },
        ],
        extraction: {
          attempted: true,
          succeeded: true,
          adapter: 'asar',
          toolUsed: 'asar',
          extractedFilesCount: 12,
          outputPath: dir,
          confidence: 'high',
          notes: [],
        },
      });
      const graph = buildNativeBinaryGraph(report);
      graph.nodes[0] = { ...graph.nodes[0], layer: null };

      const { generatedDocsCount } = await materializeBinaryWorkspace(dir, report, graph);
      expect(generatedDocsCount).toBe(2);

      const findingsMd = await fs.readFile(path.join(dir, 'findings', 'secrets-and-urls.md'), 'utf-8');
      expect(findingsMd).toContain('https://api.example.com');
      await expect(fs.access(path.join(dir, 'bin'))).rejects.toThrow();

      // Safety checks
      expect(sanitizeFileName('')).toBe('unnamed');
      await writeSafeFile(dir, '../escape.md', 'nope');
      await expect(fs.access(path.resolve(dir, '../escape.md'))).rejects.toThrow();
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});
