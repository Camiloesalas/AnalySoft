import { describe, expect, it } from 'vitest';
import { averageSectionEntropy, computeShannonEntropy } from '../src/entropy';
import { inspectPeBuffer } from '../src/pe-reader';
import { computeClonabilityRisk } from '../src/risk-scorer';
import { scanBinaryStrings } from '../src/strings-scanner';
import { detectBinaryTechnology } from '../src/tech-detector';
import { buildSyntheticPe } from './fixtures';

describe('pe-reader, entropy, tech-detector, strings, risk-scorer', () => {
  it('computes Shannon entropy accurately for uniform vs varied buffers', () => {
    expect(computeShannonEntropy(Buffer.alloc(0))).toBe(0);
    expect(computeShannonEntropy(Buffer.alloc(100, 0x41))).toBe(0);
    const fullAlphabet = Buffer.from(Array.from({ length: 256 }, (_, i) => i));
    expect(computeShannonEntropy(fullAlphabet)).toBe(8);
    expect(averageSectionEntropy([])).toBe(0);
  });

  it('rejects invalid non-PE buffers safely', () => {
    const res = inspectPeBuffer(Buffer.from('not a pe binary'));
    expect(res.isValidPe).toBe(false);
    expect(res.sections).toEqual([]);
  });

  it('detects 64-bit .NET CLR header, Authenticode signature, PDB path, and UPX packer', async () => {
    const peBuf = buildSyntheticPe({
      is64Bit: true,
      hasClr: true,
      hasSignature: true,
      sectionName: 'UPX0',
      pdbPath: 'C:\\Users\\dev\\MyApp\\bin\\Release\\MyApp.pdb',
    });

    const pe = inspectPeBuffer(peBuf);
    expect(pe.isValidPe).toBe(true);
    expect(pe.is64Bit).toBe(true);
    expect(pe.hasClrHeader).toBe(true);
    expect(pe.hasSecuritySignature).toBe(true);
    expect(pe.packerDetected).toBe('UPX');
    expect(pe.pdbPath).toBe('C:\\Users\\dev\\MyApp\\bin\\Release\\MyApp.pdb');

    const tech = await detectBinaryTechnology('C:\\fake\\MyApp.exe', peBuf, pe);
    expect(tech.technology).toBe('dotnet');
  });

  it('detects PyInstaller, Java, Go, Rust, and Native PE variants', async () => {
    const pyBuf = buildSyntheticPe({
      tailBytes: Buffer.from([0x4d, 0x45, 0x49, 0x0c, 0x0b, 0x0a, 0x0b, 0x0e]),
    });
    expect((await detectBinaryTechnology('a.exe', pyBuf, inspectPeBuffer(pyBuf))).technology).toBe(
      'python-pyinstaller',
    );

    const javaBuf = buildSyntheticPe({ tailBytes: Buffer.from('Launch4j wrapper', 'ascii') });
    expect((await detectBinaryTechnology('j.exe', javaBuf, inspectPeBuffer(javaBuf))).technology).toBe(
      'java',
    );

    const goBuf = buildSyntheticPe({ tailBytes: Buffer.from('Go buildinfo v1', 'ascii') });
    expect((await detectBinaryTechnology('g.exe', goBuf, inspectPeBuffer(goBuf))).technology).toBe('go');

    const rustBuf = buildSyntheticPe({ tailBytes: Buffer.from('rustc 1.80.0', 'ascii') });
    expect((await detectBinaryTechnology('r.exe', rustBuf, inspectPeBuffer(rustBuf))).technology).toBe(
      'rust',
    );

    const nativeBuf = buildSyntheticPe();
    expect((await detectBinaryTechnology('n.exe', nativeBuf, inspectPeBuffer(nativeBuf))).technology).toBe(
      'native',
    );
  });

  it('scans secrets, internal URLs, and PDB paths with redaction', () => {
    const sample = Buffer.from(
      [
        ['AKIA', 'IOSFODNN7EXAMPLE'].join(''),
        'mongodb+srv://admin:supersecret@cluster.example.net/prod',
        'http://localhost:3001/api/internal',
      ].join('\0\0'),
      'ascii',
    );

    const res = scanBinaryStrings(sample, 'C:\\dev\\app.pdb');
    expect(res.stringsSampleCount).toBeGreaterThanOrEqual(3);
    expect(res.findings.some((f) => f.kind === 'pdb-path')).toBe(true);
    expect(res.findings.some((f) => f.kind === 'api-key' && f.preview.includes('***'))).toBe(true);
    expect(res.findings.some((f) => f.kind === 'connection-string')).toBe(true);
    expect(res.findings.some((f) => f.kind === 'internal-url')).toBe(true);
  });

  it('computes high clonability risk for unprotected Electron/dotnet vs lower for native', () => {
    const electronRisk = computeClonabilityRisk({
      technology: 'electron',
      packerDetected: null,
      isSigned: false,
      pdbPath: 'C:\\dev\\app.pdb',
      sections: [],
      findings: [
        { kind: 'api-key', label: 'Key', preview: 'sk-***', severity: 'critical' },
      ],
      readabilityScore: 90,
    });
    expect(electronRisk.riskLevel).toBe('critical');
    expect(electronRisk.clonabilityRiskScore).toBeGreaterThanOrEqual(85);
    expect(electronRisk.recommendations.length).toBeGreaterThanOrEqual(3);

    const nativeRisk = computeClonabilityRisk({
      technology: 'native',
      packerDetected: 'UPX',
      isSigned: true,
      pdbPath: null,
      sections: [],
      findings: [],
      readabilityScore: null,
    });
    expect(nativeRisk.riskLevel).toBe('low');
    expect(nativeRisk.clonabilityRiskScore).toBeLessThan(35);
  });
});

