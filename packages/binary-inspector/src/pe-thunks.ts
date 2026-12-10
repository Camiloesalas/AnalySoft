import { readCString, rvaToOffset, type RawSectionMap } from './pe-rva';

const MAX_FUNCS_PER_DLL = 80;

function readHintName(buf: Buffer, nameRva: number, sections: RawSectionMap[]): string {
  const hintOff = rvaToOffset(nameRva, sections);
  return hintOff < 0 ? '' : readCString(buf, hintOff + 2);
}

function decodeThunkEntry(
  buf: Buffer,
  off: number,
  is64Bit: boolean,
  sections: RawSectionMap[],
): string | null {
  if (is64Bit) {
    const val = buf.readBigUInt64LE(off);
    if (val === 0n) return null;
    return (val & 0x8000000000000000n) !== 0n
      ? `Ordinal#${Number(val & 0xffffn)}`
      : readHintName(buf, Number(val & 0x7fffffffn), sections);
  }
  const val = buf.readUInt32LE(off);
  if (val === 0) return null;
  return (val & 0x80000000) !== 0
    ? `Ordinal#${val & 0xffff}`
    : readHintName(buf, val & 0x7fffffff, sections);
}

export function readThunkFunctions(
  buf: Buffer,
  thunkRva: number,
  is64Bit: boolean,
  sections: RawSectionMap[],
): string[] {
  const startOff = rvaToOffset(thunkRva, sections);
  if (startOff < 0) return [];

  const step = is64Bit ? 8 : 4;
  const funcs: string[] = [];

  for (let i = 0; i < MAX_FUNCS_PER_DLL; i++) {
    const off = startOff + i * step;
    if (off + step > buf.length) break;
    const name = decodeThunkEntry(buf, off, is64Bit, sections);
    if (name === null) break;
    if (name) funcs.push(name);
  }

  return funcs;
}
