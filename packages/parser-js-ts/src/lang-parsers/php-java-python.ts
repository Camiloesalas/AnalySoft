import type { ParsedFile } from '../parser';
import { parsePhpFile } from '@analysoft/parser-php';
import { parseJavaKtFile } from '@analysoft/parser-java-kt';
import { parsePythonFile } from '@analysoft/parser-python';

export function runPhpParse(filePath: string, projectRoot: string): ParsedFile | null {
  try {
    const result = parsePhpFile(filePath, projectRoot);
    if (!result) return null;
    return {
      id: result.id,
      absolutePath: result.absolutePath,
      language: 'php',
      loc: result.loc,
      exports: [],
      rawImports: result.rawImports.map((imp) => ({
        specifier: imp.specifier,
        importedSymbols: imp.importedSymbols ?? [],
        isDynamic: false,
      })),
      cyclomaticComplexity: result.cyclomaticComplexity,
      maxFunctionCC: result.maxFunctionCC,
      avgFunctionCC: result.avgFunctionCC,
      highComplexityFunctionsCount: result.highComplexityFunctionsCount,
      functionCount: result.functionCount,
      totalFileCC: result.totalFileCC,
      ccMeasurementMode: result.ccMeasurementMode,
    };
  } catch {
    return null;
  }
}

export function runJavaParse(filePath: string, projectRoot: string, ext: string): ParsedFile | null {
  try {
    const result = parseJavaKtFile(filePath, projectRoot);
    if (!result) return null;
    return {
      id: result.id,
      absolutePath: result.absolutePath,
      language: ext === '.java' ? 'java' : 'kt',
      loc: result.loc,
      exports: [],
      rawImports: result.rawImports.map((imp) => ({
        specifier: imp.specifier,
        importedSymbols: imp.importedSymbols ?? [],
        isDynamic: false,
      })),
      cyclomaticComplexity: result.cyclomaticComplexity,
      maxFunctionCC: result.maxFunctionCC,
      avgFunctionCC: result.avgFunctionCC,
      highComplexityFunctionsCount: result.highComplexityFunctionsCount,
      functionCount: result.functionCount,
      totalFileCC: result.totalFileCC,
      ccMeasurementMode: result.ccMeasurementMode,
    };
  } catch {
    return null;
  }
}

export function runPythonParse(filePath: string, projectRoot: string): ParsedFile | null {
  try {
    const result = parsePythonFile(filePath, projectRoot);
    if (!result) return null;
    return {
      id: result.id,
      absolutePath: result.absolutePath,
      language: 'py',
      loc: result.loc,
      exports: [],
      rawImports: result.rawImports.map((imp) => ({
        specifier: imp.specifier,
        importedSymbols: imp.importedSymbols ?? [],
        isDynamic: false,
      })),
      cyclomaticComplexity: result.cyclomaticComplexity,
      maxFunctionCC: result.maxFunctionCC,
      avgFunctionCC: result.avgFunctionCC,
      highComplexityFunctionsCount: result.highComplexityFunctionsCount,
      functionCount: result.functionCount,
      totalFileCC: result.totalFileCC,
      ccMeasurementMode: result.ccMeasurementMode,
    };
  } catch {
    return null;
  }
}
