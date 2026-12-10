import { readRawSectionMap, rvaToOffset, type RawSectionMap } from './pe-rva';

export interface ImportTableLocation {
  is64Bit: boolean;
  descBase: number;
  sections: RawSectionMap[];
}

export function locateImportTable(buf: Buffer): ImportTableLocation | null {
  if (buf.length < 64 || buf[0] !== 0x4d || buf[1] !== 0x5a) return null;
  const peOffset = buf.readUInt32LE(0x3c);
  if (peOffset + 26 > buf.length || buf.subarray(peOffset, peOffset + 4).toString('ascii') !== 'PE\0\0') {
    return null;
  }

  const numSections = buf.readUInt16LE(peOffset + 6);
  const optSize = buf.readUInt16LE(peOffset + 20);
  const optOffset = peOffset + 24;
  const optEnd = Math.min(buf.length, optOffset + optSize);
  if (optOffset + 2 > optEnd) return null;

  const magic = buf.readUInt16LE(optOffset);
  if (![0x10b, 0x20b].includes(magic)) return null;

  const is64Bit = magic === 0x20b;
  const importDirOff = optOffset + (is64Bit ? 112 : 96) + 8;
  const importRva = importDirOff + 8 <= optEnd ? buf.readUInt32LE(importDirOff) : 0;
  if (importRva === 0) return null;

  const sections = readRawSectionMap(buf, optOffset + optSize, numSections);
  const descBase = rvaToOffset(importRva, sections);
  return descBase < 0 ? null : { is64Bit, descBase, sections };
}

