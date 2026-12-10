import type { PeSectionInfo } from '@analysoft/types';
import { computeShannonEntropy } from './entropy';

const IMAGE_SCN_MEM_EXECUTE = 0x20000000;
const HIGH_ENTROPY_THRESHOLD = 7.2;

const PACKER_SECTION_PREFIXES: ReadonlyArray<[string, string]> = [
  ['upx', 'UPX'],
  ['.aspack', 'ASPack'],
  ['.mpress', 'MPRESS'],
  ['.vmp', 'VMProtect'],
  ['.themida', 'Themida'],
  ['.enigma', 'Enigma Protector'],
];

export function detectPackerFromSections(sections: PeSectionInfo[]): string | null {
  for (const sec of sections) {
    const lower = sec.name.toLowerCase();
    const match = PACKER_SECTION_PREFIXES.find(([prefix]) => lower.startsWith(prefix));
    if (match) return match[1];
  }
  return null;
}

export function extractPdbPath(buf: Buffer): string | null {
  const sig = Buffer.from('RSDS', 'ascii');
  let searchFrom = 0;

  while (searchFrom < buf.length) {
    const idx = buf.indexOf(sig, searchFrom);
    if (idx < 0) return null;

    const pathStart = idx + 24;
    if (pathStart >= buf.length) return null;
    const nul = buf.indexOf(0, pathStart);
    const end = Math.min(buf.length, pathStart + 260, nul < 0 ? buf.length : nul);
    const candidate = buf.subarray(pathStart, end).toString('utf-8').replace(/[\x00-\x1f\x7f]/g, '').trim();
    if (candidate.toLowerCase().endsWith('.pdb')) return candidate;
    searchFrom = idx + 4;
  }

  return null;
}

export function readPeSections(buf: Buffer, tableOffset: number, count: number): PeSectionInfo[] {
  const sections: PeSectionInfo[] = [];
  const safeCount = Math.min(count, 64);

  for (let i = 0; i < safeCount; i++) {
    const off = tableOffset + i * 40;
    if (off + 40 > buf.length) break;

    const name = buf.subarray(off, off + 8).toString('ascii').replace(/\0+$/, '');
    const virtualSize = buf.readUInt32LE(off + 8);
    const rawSize = buf.readUInt32LE(off + 16);
    const rawPtr = buf.readUInt32LE(off + 20);
    const characteristics = buf.readUInt32LE(off + 36);
    const sliceEnd = Math.min(buf.length, rawPtr + rawSize);
    const entropy =
      rawSize > 0 && rawPtr < buf.length
        ? computeShannonEntropy(buf.subarray(rawPtr, sliceEnd))
        : 0;

    sections.push({
      name: name || `sec_${i}`,
      virtualSize,
      rawSize,
      entropy,
      isExecutable: (characteristics & IMAGE_SCN_MEM_EXECUTE) !== 0,
      isHighEntropy: entropy >= HIGH_ENTROPY_THRESHOLD,
    });
  }

  return sections;
}

