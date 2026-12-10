export interface RawCSharpImport {
  specifier: string;
  importedSymbols: string[];
}

export function extractRegexCSharp(source: string, rawImports: RawCSharpImport[]): string | null {
  const usingLines = source.match(/^(?:global\s+)?using\s+(?:static\s+)?([a-zA-Z0-9_.]+);/gm);
  if (usingLines) {
    for (const line of usingLines) {
      const match = line.match(/using\s+(?:static\s+)?([a-zA-Z0-9_.]+);/);
      if (match?.[1] && !rawImports.some((i) => i.specifier === match[1])) {
        rawImports.push({ specifier: match[1], importedSymbols: [] });
      }
    }
  }

  const nsMatch = source.match(/^namespace\s+([a-zA-Z0-9_.]+)/m);
  return nsMatch ? nsMatch[1] : null;
}
