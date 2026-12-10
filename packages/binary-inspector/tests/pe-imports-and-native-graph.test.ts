import { describe, expect, it } from 'vitest';
import type { BinaryAuditReport } from '@analysoft/types';
import { buildNativeBinaryGraph } from '../src/native-graph-builder';
import { classifyDllCapability, summarizeCapabilities } from '../src/native-capabilities';
import { extractPeImports } from '../src/pe-imports';

function buildSyntheticPeWithImports(is64Bit: boolean): Buffer {
  const peOffset = 0x80;
  const optSize = is64Bit ? 240 : 224;
  const secTableOff = peOffset + 24 + optSize;
  const rdataVA = 0x2000;
  const rdataRaw = 0x400;
  const rdataSize = 0x400;
  const buf = Buffer.alloc(rdataRaw + rdataSize);

  buf.write('MZ', 0, 'ascii');
  buf.writeUInt32LE(peOffset, 0x3c);
  buf.write('PE\0\0', peOffset, 'ascii');
  buf.writeUInt16LE(1, peOffset + 6);
  buf.writeUInt16LE(optSize, peOffset + 20);

  const optOffset = peOffset + 24;
  buf.writeUInt16LE(is64Bit ? 0x20b : 0x10b, optOffset);
  const countRel = is64Bit ? 108 : 92;
  const dirRel = is64Bit ? 112 : 96;
  buf.writeUInt32LE(16, optOffset + countRel);
  // Data Directory #1 = Import Table at rdataVA + 0
  buf.writeUInt32LE(rdataVA, optOffset + dirRel + 8);
  buf.writeUInt32LE(60, optOffset + dirRel + 12);

  // .rdata section
  buf.write('.rdata', secTableOff, 'ascii');
  buf.writeUInt32LE(rdataSize, secTableOff + 8);
  buf.writeUInt32LE(rdataVA, secTableOff + 12);
  buf.writeUInt32LE(rdataSize, secTableOff + 16);
  buf.writeUInt32LE(rdataRaw, secTableOff + 20);

  // Layout inside .rdata (file offset rdataRaw = 0x400, RVA = 0x2000)
  // 0x00..0x3B: 3 descriptors (WS2_32.dll, KERNEL32.dll, null)
  const wsNameOff = 0x60;
  const k32NameOff = 0x70;
  const wsThunkOff = 0x90;
  const k32ThunkOff = 0xb0;
  const fnWsaOff = 0xe0;
  const fnCreateFileOff = 0x100;

  buf.write('WS2_32.dll\0', rdataRaw + wsNameOff, 'ascii');
  buf.write('KERNEL32.dll\0', rdataRaw + k32NameOff, 'ascii');
  buf.writeUInt16LE(1, rdataRaw + fnWsaOff);
  buf.write('WSAStartup\0', rdataRaw + fnWsaOff + 2, 'ascii');
  buf.writeUInt16LE(2, rdataRaw + fnCreateFileOff);
  buf.write('CreateFileW\0', rdataRaw + fnCreateFileOff + 2, 'ascii');

  // Descriptor 0: WS2_32.dll
  buf.writeUInt32LE(rdataVA + wsThunkOff, rdataRaw + 0);
  buf.writeUInt32LE(rdataVA + wsNameOff, rdataRaw + 12);
  buf.writeUInt32LE(rdataVA + wsThunkOff, rdataRaw + 16);

  // Descriptor 1: KERNEL32.dll
  buf.writeUInt32LE(rdataVA + k32ThunkOff, rdataRaw + 20);
  buf.writeUInt32LE(rdataVA + k32NameOff, rdataRaw + 32);
  buf.writeUInt32LE(rdataVA + k32ThunkOff, rdataRaw + 36);

  // Thunks
  if (is64Bit) {
    buf.writeBigUInt64LE(BigInt(rdataVA + fnWsaOff), rdataRaw + wsThunkOff);
    buf.writeBigUInt64LE(0x800000000000002an, rdataRaw + wsThunkOff + 8);
    buf.writeBigUInt64LE(BigInt(rdataVA + fnCreateFileOff), rdataRaw + k32ThunkOff);
  } else {
    buf.writeUInt32LE(rdataVA + fnWsaOff, rdataRaw + wsThunkOff);
    buf.writeUInt32LE(0x8000002a >>> 0, rdataRaw + wsThunkOff + 4);
    buf.writeUInt32LE(rdataVA + fnCreateFileOff, rdataRaw + k32ThunkOff);
  }

  return buf;
}

describe('PE Import Table (IAT) & Native Binary Graph', () => {
  it('parses 32-bit and 64-bit PE Import Tables with named functions and ordinals', () => {
    for (const is64 of [false, true]) {
      const imports = extractPeImports(buildSyntheticPeWithImports(is64));
      expect(imports).toHaveLength(2);
      expect(imports[0]).toMatchObject({
        dll: 'WS2_32.dll',
        category: 'network',
        functions: ['WSAStartup', 'Ordinal#42'],
      });
      expect(imports[1]).toMatchObject({
        dll: 'KERNEL32.dll',
        category: 'filesystem',
        functions: ['CreateFileW'],
      });
    }
  });

  it('classifies capabilities and builds a synthetic ProjectGraph for native binaries', () => {
    expect(classifyDllCapability('USER32.dll', [])).toBe('ui');
    expect(classifyDllCapability('custom.dll', ['CryptEncrypt'])).toBe('crypto');
    expect(classifyDllCapability('unknown.dll', ['Foo'])).toBe('system');
    expect(summarizeCapabilities(['network', 'network', 'ui'])).toHaveLength(2);

    const report: BinaryAuditReport = {
      fileName: 'tool.exe',
      fileSizeBytes: 1_570_000,
      analyzedAt: '2026-12-06T23:00:00.000Z',
      mode: 'audit',
      technology: 'native',
      technologyLabel: 'Nativo (C / C++ / Delphi)',
      technologySignals: ['Ejecutable PE válido'],
      packerDetected: null,
      isSigned: false,
      is64Bit: false,
      pdbPath: null,
      sections: [
        { name: '.text', virtualSize: 4096, rawSize: 4096, entropy: 6.1, isExecutable: true, isHighEntropy: false },
      ],
      averageEntropy: 6.1,
      imports: [
        { dll: 'WS2_32.dll', functions: ['WSAStartup', 'connect'], category: 'network' },
        { dll: 'USER32.dll', functions: ['MessageBoxW'], category: 'ui' },
      ],
      capabilities: summarizeCapabilities(['network', 'ui']),
      stringsSampleCount: 50,
      findings: [],
      readabilityScore: null,
      clonabilityRiskScore: 27,
      riskLevel: 'low',
      recommendations: [],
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
    };

    const graph = buildNativeBinaryGraph(report);
    expect(graph.nodes.some((n) => n.id === 'bin/tool.exe')).toBe(true);
    expect(graph.nodes.some((n) => n.id === 'sections/.text')).toBe(true);
    expect(graph.nodes.some((n) => n.id === 'capabilities/network')).toBe(true);
    expect(graph.nodes.some((n) => n.id === 'imports/WS2_32.dll')).toBe(true);
    expect(graph.edges.length).toBeGreaterThanOrEqual(5);
  });
});

