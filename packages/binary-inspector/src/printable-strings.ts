const MAX_SCAN_BYTES = 16 * 1024 * 1024;

export function extractPrintableChunks(buf: Buffer): string[] {
  const limit = Math.min(buf.length, MAX_SCAN_BYTES);
  const chunks: string[] = [];
  let start = -1;

  for (let i = 0; i < limit; i++) {
    const c = buf[i];
    const printable = c >= 0x20 && c <= 0x7e;
    if (printable && start < 0) {
      start = i;
    } else if (!printable && start >= 0) {
      if (i - start >= 6) chunks.push(buf.subarray(start, i).toString('ascii'));
      start = -1;
    }
  }
  if (start >= 0 && limit - start >= 6) {
    chunks.push(buf.subarray(start, limit).toString('ascii'));
  }
  return chunks;
}

