import * as fs from 'fs/promises';
import * as path from 'path';
import type { BinaryTechnology } from '@analysoft/types';
import type { PeInspectionResult } from './pe-reader';

export interface TechDetectionResult {
  technology: BinaryTechnology;
  technologyLabel: string;
  signals: string[];
  asarPath: string | null;
}

const PYINSTALLER_COOKIE = Buffer.from([0x4d, 0x45, 0x49, 0x0c, 0x0b, 0x0a, 0x0b, 0x0e]);
const DOTNET_HOSTFXR_MARKER = Buffer.from('hostfxr.dll', 'ascii');
const DOTNET_CORECLR_MARKER = Buffer.from('coreclr.dll', 'ascii');

async function findElectronAsar(binaryPath: string): Promise<string | null> {
  if (binaryPath.toLowerCase().endsWith('.asar')) return binaryPath;
  const candidate = path.join(path.dirname(binaryPath), 'resources', 'app.asar');
  try {
    await fs.access(candidate);
    return candidate;
  } catch {
    return null;
  }
}

function hasMarker(buf: Buffer, marker: string): boolean {
  return buf.indexOf(Buffer.from(marker, 'ascii')) >= 0;
}

export async function detectBinaryTechnology(
  binaryPath: string,
  buf: Buffer,
  pe: PeInspectionResult,
): Promise<TechDetectionResult> {
  const asarPath = await findElectronAsar(binaryPath);
  if (asarPath) {
    return {
      technology: 'electron',
      technologyLabel: 'Electron (JavaScript / TypeScript)',
      signals: [`Archivo ASAR detectado: ${path.basename(asarPath)}`],
      asarPath,
    };
  }

  if (pe.hasClrHeader) {
    return {
      technology: 'dotnet',
      technologyLabel: '.NET (C# / IL administrado)',
      signals: ['Cabecera PE CLR (Data Directory #14) presente'],
      asarPath: null,
    };
  }

  if (buf.indexOf(PYINSTALLER_COOKIE) >= 0) {
    return {
      technology: 'python-pyinstaller',
      technologyLabel: 'Python (PyInstaller)',
      signals: ['Cookie de PyInstaller (MEI) detectada en overlay'],
      asarPath: null,
    };
  }

  if (hasMarker(buf, 'META-INF/MANIFEST.MF') || hasMarker(buf, 'Launch4j')) {
    return {
      technology: 'java',
      technologyLabel: 'Java empaquetado (JAR / Launch4j)',
      signals: ['Firma de JAR / Launch4j detectada'],
      asarPath: null,
    };
  }

  if (hasMarker(buf, 'Go buildinfo') || pe.sections.some((s) => s.name === '.gopclntab')) {
    return {
      technology: 'go',
      technologyLabel: 'Go (binario nativo)',
      signals: ['Metadatos de compilación Go detectados'],
      asarPath: null,
    };
  }

  if (buf.indexOf(DOTNET_CORECLR_MARKER) >= 0 || buf.indexOf(DOTNET_HOSTFXR_MARKER) >= 0) {
    return {
      technology: 'dotnet',
      technologyLabel: '.NET Single-File / AppHost',
      signals: ['Marcador coreclr / hostfxr detectado'],
      asarPath: null,
    };
  }

  if (hasMarker(buf, 'rustc')) {
    return {
      technology: 'rust',
      technologyLabel: 'Rust (binario nativo)',
      signals: ['Marcadores de compilador rustc detectados'],
      asarPath: null,
    };
  }

  if (pe.isValidPe) {
    return {
      technology: 'native',
      technologyLabel: 'Nativo (C / C++ / Delphi)',
      signals: ['Ejecutable PE válido sin runtime administrado'],
      asarPath: null,
    };
  }

  return {
    technology: 'unknown',
    technologyLabel: 'Desconocido (no es PE válido ni ASAR)',
    signals: [],
    asarPath: null,
  };
}

