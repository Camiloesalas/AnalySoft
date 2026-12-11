import type { ParsedFile } from '../parser';
import { parseGoFile } from '@analysoft/parser-go';
import { parseCSharpFile } from '@analysoft/parser-csharp';
import { parseRubyFile } from '@analysoft/parser-ruby';
import { parseSwiftFile } from '@analysoft/parser-swift';
import { parseRustFile } from '@analysoft/parser-rust';

export function runGoParse(filePath: string, projectRoot: string): ParsedFile | null {
  try {
    const result = parseGoFile(filePath, projectRoot);
    if (!result) return null;
    return {
      id: result.id,
      absolutePath: result.absolutePath,
      language: 'go',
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

export function runCSharpParse(filePath: string, projectRoot: string): ParsedFile | null {
  try {
    const result = parseCSharpFile(filePath, projectRoot);
    if (!result) return null;
    return {
      id: result.id,
      absolutePath: result.absolutePath,
      language: 'cs',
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

export function runRubyParse(filePath: string, projectRoot: string): ParsedFile | null {
  try {
    const result = parseRubyFile(filePath, projectRoot);
    if (!result) return null;
    return {
      id: result.id,
      absolutePath: result.absolutePath,
      language: 'rb',
      loc: result.loc,
      exports: [],
      rawImports: result.rawImports.map((imp) => ({
        specifier: imp.specifier,
        importedSymbols: imp.importedSymbols ?? [],
        isDynamic: false,
      })),
      cyclomaticComplexity: result.cyclomaticComplexity,
      totalFileCC: result.totalFileCC,
      ccMeasurementMode: result.ccMeasurementMode,
    };
  } catch {
    return null;
  }
}

export function runSwiftParse(filePath: string, projectRoot: string): ParsedFile | null {
  try {
    const result = parseSwiftFile(filePath, projectRoot);
    if (!result) return null;
    return {
      id: result.id,
      absolutePath: result.absolutePath,
      language: 'swift',
      loc: result.loc,
      exports: [],
      rawImports: result.rawImports.map((imp) => ({
        specifier: imp.specifier,
        importedSymbols: imp.importedSymbols ?? [],
        isDynamic: false,
      })),
      cyclomaticComplexity: result.cyclomaticComplexity,
      totalFileCC: result.totalFileCC,
      ccMeasurementMode: result.ccMeasurementMode,
    };
  } catch {
    return null;
  }
}

export function runRustParse(filePath: string, projectRoot: string): ParsedFile | null {
  try {
    const result = parseRustFile(filePath, projectRoot);
    if (!result) return null;
    return {
      id: result.id,
      absolutePath: result.absolutePath,
      language: 'rs',
      loc: result.loc,
      testLoc: result.testLoc,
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
