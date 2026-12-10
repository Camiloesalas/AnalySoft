import type Parser from 'tree-sitter';

export interface RawGoImport {
  specifier: string;
  importedSymbols: string[];
}

export function processImportSpec(node: Parser.SyntaxNode, rawImports: RawGoImport[]): void {
  const pathNode = node.namedChildren.find((ch) => ch.type === 'interpreted_string_literal');
  if (pathNode) {
    const spec = pathNode.text.replace(/^"|"$/g, '');
    rawImports.push({ specifier: spec, importedSymbols: [] });
  }
}

export function processImportDeclaration(node: Parser.SyntaxNode, rawImports: RawGoImport[]): void {
  for (const child of node.namedChildren) {
    if (child.type === 'import_spec') {
      processImportSpec(child, rawImports);
    }
    if (child.type === 'import_spec_list') {
      for (const spec of child.namedChildren) {
        if (spec.type === 'import_spec') {
          processImportSpec(spec, rawImports);
        }
      }
    }
  }
}

export function extractRegexGoImports(source: string, rawImports: RawGoImport[]): void {
  const importMatches = source.matchAll(/import\s*\(\s*([\s\S]*?)\s*\)|import\s+"([^"]+)"/g);
  for (const m of importMatches) {
    if (m[2]) {
      if (!rawImports.some((i) => i.specifier === m[2])) {
        rawImports.push({ specifier: m[2], importedSymbols: [] });
      }
    } else if (m[1]) {
      const lines = m[1].split('\n');
      for (const line of lines) {
        const match = line.match(/"([^"]+)"/);
        if (match && !rawImports.some((i) => i.specifier === match[1])) {
          rawImports.push({ specifier: match[1], importedSymbols: [] });
        }
      }
    }
  }
}
