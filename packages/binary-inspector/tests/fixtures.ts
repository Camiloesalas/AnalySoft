export interface SyntheticPeOptions {
  is64Bit?: boolean;
  hasClr?: boolean;
  hasSignature?: boolean;
  sectionName?: string;
  sectionPayload?: Buffer;
  pdbPath?: string;
  tailBytes?: Buffer;
}

export function buildSyntheticPe(opts: SyntheticPeOptions = {}): Buffer {
  const is64 = opts.is64Bit ?? true;
  const peOffset = 0x80;
  const optSize = is64 ? 240 : 224;
  const sectionTableOffset = peOffset + 24 + optSize;
  const payloadOffset = 0x400;
  const payload = opts.sectionPayload ?? Buffer.from('Hello AnalySoft binary payload', 'ascii');
  const pdbBuf = opts.pdbPath
    ? Buffer.concat([Buffer.from('RSDS', 'ascii'), Buffer.alloc(20), Buffer.from(`${opts.pdbPath}\0`, 'ascii')])
    : Buffer.alloc(0);
  const tail = opts.tailBytes ?? Buffer.alloc(0);

  const totalSize = Math.max(payloadOffset + payload.length + pdbBuf.length + tail.length + 64, 0x600);
  const buf = Buffer.alloc(totalSize);

  buf.write('MZ', 0, 'ascii');
  buf.writeUInt32LE(peOffset, 0x3c);
  buf.write('PE\0\0', peOffset, 'ascii');
  buf.writeUInt16LE(1, peOffset + 6); // NumberOfSections
  buf.writeUInt16LE(optSize, peOffset + 20); // SizeOfOptionalHeader

  const optOffset = peOffset + 24;
  buf.writeUInt16LE(is64 ? 0x20b : 0x10b, optOffset);
  const countRel = is64 ? 108 : 92;
  const dirRel = is64 ? 112 : 96;
  buf.writeUInt32LE(16, optOffset + countRel);

  if (opts.hasSignature) {
    buf.writeUInt32LE(0x2000, optOffset + dirRel + 4 * 8);
    buf.writeUInt32LE(512, optOffset + dirRel + 4 * 8 + 4);
  }
  if (opts.hasClr) {
    buf.writeUInt32LE(0x3000, optOffset + dirRel + 14 * 8);
    buf.writeUInt32LE(72, optOffset + dirRel + 14 * 8 + 4);
  }

  // Section header
  const secName = (opts.sectionName ?? '.text').slice(0, 8);
  buf.write(secName, sectionTableOffset, 'ascii');
  buf.writeUInt32LE(payload.length, sectionTableOffset + 8);
  buf.writeUInt32LE(payload.length, sectionTableOffset + 16);
  buf.writeUInt32LE(payloadOffset, sectionTableOffset + 20);
  buf.writeUInt32LE(0x20000000, sectionTableOffset + 36); // executable

  payload.copy(buf, payloadOffset);
  pdbBuf.copy(buf, payloadOffset + payload.length);
  tail.copy(buf, payloadOffset + payload.length + pdbBuf.length);
  return buf;
}

export function buildSyntheticAsar(files: Record<string, string>): Buffer {
  const payloadBuffers: Buffer[] = [];
  const tree: Record<string, { size: number; offset: string }> = {};
  let offset = 0;

  for (const [name, content] of Object.entries(files)) {
    const contentBuf = Buffer.from(content, 'utf-8');
    tree[name] = { size: contentBuf.length, offset: String(offset) };
    payloadBuffers.push(contentBuf);
    offset += contentBuf.length;
  }

  const jsonStr = JSON.stringify({ files: tree });
  const jsonBuf = Buffer.from(jsonStr, 'utf-8');
  const paddedLen = Math.ceil(jsonBuf.length / 4) * 4;
  const headerPickleSize = 8 + paddedLen;

  const header = Buffer.alloc(16 + paddedLen);
  header.writeUInt32LE(4, 0);
  header.writeUInt32LE(headerPickleSize, 4);
  header.writeUInt32LE(4 + paddedLen, 8);
  header.writeUInt32LE(jsonBuf.length, 12);
  jsonBuf.copy(header, 16);

  return Buffer.concat([header, ...payloadBuffers]);
}

