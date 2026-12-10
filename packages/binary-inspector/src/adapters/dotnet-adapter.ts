import { execFile } from 'child_process';
import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { promisify } from 'util';
import type { BinaryExtractionInfo } from '@analysoft/types';
import type { AdapterExtractParams, BinaryAdapter } from './adapter-types';

const execFileAsync = promisify(execFile);
const DECOMPILE_TIMEOUT_MS = 60_000;

async function fileExists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

export async function resolveIlspyExecutable(): Promise<string> {
  const toolsDir = path.join(os.homedir(), '.dotnet', 'tools');
  const directExe = path.join(toolsDir, process.platform === 'win32' ? 'ilspycmd.exe' : 'ilspycmd');
  if (await fileExists(directExe)) return directExe;

  const content = await fs.readFile(path.join(toolsDir, 'ilspycmd.cmd'), 'utf-8').catch(() => '');
  const match = content.match(/"([^"]+\.exe)"/i);
  if (match) {
    const resolved = match[1].replace(/%~dp0/gi, `${toolsDir}${path.sep}`);
    if (await fileExists(resolved)) return resolved;
  }

  return 'ilspycmd';
}

async function countCsFiles(dir: string): Promise<number> {
  let count = 0;
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      count += await countCsFiles(full);
    } else if (entry.name.endsWith('.cs')) {
      count++;
    }
  }
  return count;
}

export const dotnetIlspyAdapter: BinaryAdapter = {
  name: 'dotnet-ilspycmd',
  supports: (tech) => tech === 'dotnet',
  async extract({ binaryPath, outputDir }: AdapterExtractParams): Promise<BinaryExtractionInfo> {
    await fs.mkdir(outputDir, { recursive: true });
    try {
      const executable = await resolveIlspyExecutable();
      await execFileAsync(executable, ['-p', '-o', outputDir, binaryPath], {
        shell: false,
        timeout: DECOMPILE_TIMEOUT_MS,
        maxBuffer: 8 * 1024 * 1024,
      });

      const extractedFilesCount = await countCsFiles(outputDir);
      return {
        attempted: true,
        succeeded: extractedFilesCount > 0,
        adapter: 'dotnet-ilspycmd',
        toolUsed: 'ilspycmd',
        extractedFilesCount,
        outputPath: outputDir,
        confidence: extractedFilesCount > 0 ? 'high' : 'low',
        notes:
          extractedFilesCount > 0
            ? ['Código C# y proyecto .csproj recuperados con ilspycmd.']
            : ['ilspycmd terminó pero no generó archivos .cs (posible Native AOT o protección).'],
      };
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      const missingTool = code === 'ENOENT';
      return {
        attempted: true,
        succeeded: false,
        adapter: 'dotnet-ilspycmd',
        toolUsed: 'ilspycmd',
        extractedFilesCount: 0,
        outputPath: null,
        confidence: 'none',
        notes: [
          missingTool
            ? 'ilspycmd no está instalado en el sistema. Instálalo con: dotnet tool install -g ilspycmd'
            : `Error ejecutando ilspycmd: ${err instanceof Error ? err.message : String(err)}`,
        ],
      };
    }
  },
};
