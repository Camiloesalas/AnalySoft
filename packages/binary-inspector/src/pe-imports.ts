import type { PeImportEntry } from '@analysoft/types';
import { classifyDllCapability } from './native-capabilities';
import { locateImportTable } from './pe-import-locator';
import { readCString, rvaToOffset } from './pe-rva';
import { readThunkFunctions } from './pe-thunks';

const MAX_DLLS = 64;

export function extractPeImports(buf: Buffer): PeImportEntry[] {
  const loc = locateImportTable(buf);
  if (!loc) return [];

  const imports: PeImportEntry[] = [];
  for (let i = 0; i < MAX_DLLS; i++) {
    const off = loc.descBase + i * 20;
    if (off + 20 > buf.length) break;

    const origThunk = buf.readUInt32LE(off);
    const nameRva = buf.readUInt32LE(off + 12);
    const firstThunk = buf.readUInt32LE(off + 16);
    if ((origThunk | nameRva | firstThunk) === 0) break;

    const dll = readCString(buf, rvaToOffset(nameRva, loc.sections));
    if (!dll) continue;

    const functions = readThunkFunctions(buf, origThunk || firstThunk, loc.is64Bit, loc.sections);
    imports.push({ dll, functions, category: classifyDllCapability(dll, functions) });
  }

  return imports;
}
