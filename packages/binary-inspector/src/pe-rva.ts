export interface RawSectionMap {
  virtualAddress: number;
  virtualSize: number;
  rawPtr: number;
  rawSize: number;
}

export function readCString(buf: Buffer, offset: number, maxLen = 160): string {
  if (offset < 0 || offset >= buf.length) return '';
  const endLimit = Math.min(buf.length, offset + maxLen);
  let end = offset;
  while (end < endLimit && buf[end] !== 0) end++;
  return buf.subarray(offset, end).toString('ascii');
}

export function rvaToOffset(rva: number, sections: RawSectionMap[]): number {
  for (const s of sections) {
    if (s.rawSize === 0) continue;
    const span = s.virtualSize > 0 ? Math.min(s.virtualSize, s.rawSize) : s.rawSize;
    if (rva >= s.virtualAddress && rva < s.virtualAddress + span) {
      return s.rawPtr + (rva - s.virtualAddress);
    }
  }
  return -1;
}

export function readRawSectionMap(buf: Buffer, tableOffset: number, count: number): RawSectionMap[] {
  const out: RawSectionMap[] = [];
  const safeCount = Math.min(count, 64);
  for (let i = 0; i < safeCount; i++) {
    const off = tableOffset + i * 40;
    if (off + 40 > buf.length) break;
    out.push({
      virtualSize: buf.readUInt32LE(off + 8),
      virtualAddress: buf.readUInt32LE(off + 12),
      rawSize: buf.readUInt32LE(off + 16),
      rawPtr: buf.readUInt32LE(off + 20),
    });
  }
  return out;
}
