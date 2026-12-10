import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import * as zlib from 'zlib';
import { describe, expect, it } from 'vitest';
import { exportWorkspaceToZip } from '../src/workspace-zip-exporter';

function readZipEntries(zip: Buffer): Array<{ name: string; content: string }> {
  const entries: Array<{ name: string; content: string }> = [];
  let offset = 0;
  while (offset + 30 <= zip.length && zip.readUInt32LE(offset) === 0x04034b50) {
    const compressedSize = zip.readUInt32LE(offset + 18);
    const nameLen = zip.readUInt16LE(offset + 26);
    const extraLen = zip.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLen + extraLen;
    const name = zip.subarray(nameStart, nameStart + nameLen).toString('utf-8');
    const compressed = zip.subarray(dataStart, dataStart + compressedSize);
    const content = zlib.inflateRawSync(compressed).toString('utf-8');
    entries.push({ name, content });
    offset = dataStart + compressedSize;
  }
  return entries;
}

describe('exportWorkspaceToZip', () => {
  it('packs safe workspace files under a single root folder and quarantines executable payloads', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'analysoft-zip-exp-'));
    try {
      await fs.mkdir(path.join(dir, 'src'), { recursive: true });
      await fs.mkdir(path.join(dir, 'bin'), { recursive: true });
      await fs.writeFile(path.join(dir, 'README.md'), '# Proyecto Seguro\n', 'utf-8');
      await fs.writeFile(path.join(dir, 'src', 'index.ts'), 'export const ok = true;\n', 'utf-8');
      // Embedded dangerous payloads that must NEVER be exported into the ZIP
      await fs.writeFile(path.join(dir, 'bin', 'dropper.exe'), 'MZ-FAKE-PAYLOAD', 'utf-8');
      await fs.writeFile(path.join(dir, 'src', 'run.ps1'), 'Invoke-Expression evil', 'utf-8');

      const result = await exportWorkspaceToZip(dir, 'MyApp-analysoft-project');

      expect(result.buffer.readUInt32LE(0)).toBe(0x04034b50); // PKZIP magic
      expect(result.quarantinedFiles).toEqual(['bin/dropper.exe', 'src/run.ps1']);
      expect(result.skippedFiles).toEqual([]);
      expect(result.filesIncluded).toBe(3); // README.md + src/index.ts + findings/quarantined-files.md

      const unzipped = readZipEntries(result.buffer);
      const names = unzipped.map((e) => e.name);
      expect(names).toContain('MyApp-analysoft-project/README.md');
      expect(names).toContain('MyApp-analysoft-project/src/index.ts');
      expect(names).toContain('MyApp-analysoft-project/findings/quarantined-files.md');
      expect(names.some((n) => n.endsWith('.exe') || n.endsWith('.ps1'))).toBe(false);

      const quarantineDoc = unzipped.find((e) => e.name.endsWith('quarantined-files.md'));
      expect(quarantineDoc?.content).toContain('bin/dropper.exe');
      expect(quarantineDoc?.content).toContain('src/run.ps1');
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});

