import type { PeSectionInfo } from '@analysoft/types';
import { detectPackerFromSections, extractPdbPath, readPeSections } from './pe-sections';

export interface PeInspectionResult {
  isValidPe: boolean;
  is64Bit: boolean;
  hasClrHeader: boolean;
  hasSecuritySignature: boolean;
  packerDetected: string | null;
  pdbPath: string | null;
  sections: PeSectionInfo[];
}

function hasDataDirectory(
  buf: Buffer,
  dirOffset: number,
  optEnd: number,
  dirCount: number,
  index: number,
): boolean {
  const off = dirOffset + index * 8;
  if (index >= dirCount || off + 8 > optEnd) return false;
  return buf.readUInt32LE(off) > 0 && buf.readUInt32LE(off + 4) > 0;
}

const INVALID_PE: PeInspectionResult = {
  isValidPe: false,
  is64Bit: false,
  hasClrHeader: false,
  hasSecuritySignature: false,
  packerDetected: null,
  pdbPath: null,
  sections: [],
};

export function inspectPeBuffer(buf: Buffer): PeInspectionResult {
  if (buf.length < 64 || buf[0] !== 0x4d || buf[1] !== 0x5a) return { ...INVALID_PE };

  const peOffset = buf.readUInt32LE(0x3c);
  if (peOffset + 26 > buf.length || buf.subarray(peOffset, peOffset + 4).toString('ascii') !== 'PE\0\0') {
    return { ...INVALID_PE };
  }

  const numSections = buf.readUInt16LE(peOffset + 6);
  const optSize = buf.readUInt16LE(peOffset + 20);
  const optOffset = peOffset + 24;
  const optEnd = Math.min(buf.length, optOffset + optSize);
  const magic = optOffset + 2 <= optEnd ? buf.readUInt16LE(optOffset) : 0;
  const is64Bit = magic === 0x20b;
  const dirRel = is64Bit ? 112 : 96;
  const countRel = is64Bit ? 108 : 92;
  const dirCount = optOffset + countRel + 4 <= optEnd ? buf.readUInt32LE(optOffset + countRel) : 0;

  const sections = readPeSections(buf, optOffset + optSize, numSections);
  return {
    isValidPe: true,
    is64Bit,
    hasClrHeader: hasDataDirectory(buf, optOffset + dirRel, optEnd, dirCount, 14),
    hasSecuritySignature: hasDataDirectory(buf, optOffset + dirRel, optEnd, dirCount, 4),
    packerDetected: detectPackerFromSections(sections),
    pdbPath: extractPdbPath(buf),
    sections,
  };
}
