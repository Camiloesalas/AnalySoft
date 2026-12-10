import * as zlib from 'zlib';

export interface ZipEntry {
  /** POSIX relative path inside the archive (e.g. "app-project/README.md"). */
  name: string;
  data: Buffer;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(data: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildLocalHeader(
  nameBuf: Buffer,
  checksum: number,
  compressedSize: number,
  uncompressedSize: number,
): Buffer {
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50, 0); // Local file header signature
  header.writeUInt16LE(20, 4); // Version needed (2.0)
  header.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
  header.writeUInt16LE(8, 8); // Compression method: DEFLATE
  header.writeUInt16LE(0x0021, 12); // Valid DOS date (1980-01-01)
  header.writeUInt32LE(checksum, 14);
  header.writeUInt32LE(compressedSize, 18);
  header.writeUInt32LE(uncompressedSize, 22);
  header.writeUInt16LE(nameBuf.length, 26);
  return header;
}

function buildCentralHeader(
  nameBuf: Buffer,
  checksum: number,
  compressedSize: number,
  uncompressedSize: number,
  localOffset: number,
): Buffer {
  const header = Buffer.alloc(46);
  header.writeUInt32LE(0x02014b50, 0); // Central directory signature
  header.writeUInt16LE(20, 4); // Version made by
  header.writeUInt16LE(20, 6); // Version needed
  header.writeUInt16LE(0x0800, 8); // UTF-8 filename flag
  header.writeUInt16LE(8, 10); // Compression method: DEFLATE
  header.writeUInt16LE(0x0021, 14); // Valid DOS date (1980-01-01)
  header.writeUInt32LE(checksum, 16);
  header.writeUInt32LE(compressedSize, 20);
  header.writeUInt32LE(uncompressedSize, 24);
  header.writeUInt16LE(nameBuf.length, 28);
  header.writeUInt32LE(localOffset, 42);
  return header;
}

/**
 * Creates a standard PKZIP (DEFLATE + UTF-8) buffer with zero external dependencies.
 */
export function buildZipBuffer(entries: ZipEntry[]): Buffer {
  if (entries.length > 0xffff) {
    throw new Error('ZIP excede el límite de 65,535 entradas.');
  }
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const cleanName = entry.name
      .replace(/\\/g, '/')
      .split('/')
      .filter((seg) => seg && seg !== '.' && seg !== '..')
      .join('/');
    if (!cleanName) continue;
    const nameBuf = Buffer.from(cleanName, 'utf-8');
    const checksum = crc32(entry.data);
    const compressed = zlib.deflateRawSync(entry.data);

    const localHeader = buildLocalHeader(nameBuf, checksum, compressed.length, entry.data.length);
    const centralHeader = buildCentralHeader(
      nameBuf,
      checksum,
      compressed.length,
      entry.data.length,
      offset,
    );

    localParts.push(localHeader, nameBuf, compressed);
    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralSize = centralParts.reduce((acc, part) => acc + part.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

