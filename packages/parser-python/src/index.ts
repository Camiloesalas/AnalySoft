import Parser from 'tree-sitter';
import Python from 'tree-sitter-python';
import * as fs from 'fs';
import * as path from 'path';
import type { SupportedLanguage } from '@analysoft/types';

const pythonParser = new Parser();
pythonParser.setLanguage(Python);

export interface RawPythonImport {
  specifier: string;
  importedSymbols: string[];
}

export interface ParsedPythonFile {
  id: string;
  absolutePath: string;
  language: SupportedLanguage;
  loc: number;
  rawImports: RawPythonImport[];
  cyclomaticComplexity: number;
}

export function parsePythonFile(absolutePath: string, projectRoot: string): ParsedPythonFile | null {
  let source: string;
  try {
    source = fs.readFileSync(absolutePath, 'utf-8');
  } catch {
    return null;
  }

  let tree: Parser.Tree;
  try {
    tree = pythonParser.parse(source);
  } catch {
    return null;
  }

  const rawImports: RawPythonImport[] = [];
  let cyclomaticComplexity = 1;

  const cursor = tree.walk();

  const traverse = (c: Parser.TreeCursor) => {
    const node = c.currentNode;
    const type = node.type;

    // Cyclomatic complexity in Python
    if (['if_statement', 'for_statement', 'while_statement', 'except_clause', 'conditional_expression', 'boolean_operator'].includes(type)) {
      cyclomaticComplexity++;
    }

    // import_statement: import a, b
    if (type === 'import_statement') {
      const text = node.text;
      const matches = text.match(/import\s+([a-zA-Z0-9_.,\s]+)/);
      if (matches) {
        const modules = matches[1].split(',').map(m => m.trim().split(/\s+as\s+/)[0]);
        for (const mod of modules) {
          if (mod) rawImports.push({ specifier: mod, importedSymbols: [] });
        }
      }
    }

    // import_from_statement: from x import y
    if (type === 'import_from_statement') {
      const text = node.text;
      const match = text.match(/from\s+([a-zA-Z0-9_.]+)\s+import/);
      if (match) {
        rawImports.push({ specifier: match[1].trim(), importedSymbols: [] });
      }
    }

    if (c.gotoFirstChild()) {
      traverse(c);
      while (c.gotoNextSibling()) {
        traverse(c);
      }
      c.gotoParent();
    }
  };

  traverse(cursor);

  // Fallback regex scan for Python imports if AST missed any
  const fromImportLines = source.match(/^(?:from\s+([a-zA-Z0-9_.]+)\s+import|import\s+([a-zA-Z0-9_.]+))/gm);
  if (fromImportLines) {
    for (const line of fromImportLines) {
      const fromMatch = line.match(/^from\s+([a-zA-Z0-9_.]+)\s+import/);
      const impMatch = line.match(/^import\s+([a-zA-Z0-9_.]+)/);
      const spec = fromMatch ? fromMatch[1] : impMatch ? impMatch[1] : null;
      if (spec && !rawImports.some(i => i.specifier === spec)) {
        rawImports.push({ specifier: spec, importedSymbols: [] });
      }
    }
  }

  const id = path.relative(projectRoot, absolutePath).replace(/\\/g, '/');
  const loc = source.split('\n').length;

  return {
    id,
    absolutePath,
    language: 'py',
    loc,
    rawImports,
    cyclomaticComplexity,
  };
}

/**
 * Resolves a Python import specifier (e.g. app.services.user_service) to a relative file ID.
 */
export function resolvePythonImport(specifier: string, fileIds: Set<string>): string | null {
  // app.services.user_service -> app/services/user_service
  const pathLike = specifier.replace(/\./g, '/');

  const candidates = [
    `${pathLike}.py`,
    `${pathLike}/__init__.py`,
  ];

  for (const cand of candidates) {
    if (fileIds.has(cand)) return cand;
    const candLower = cand.toLowerCase();
    for (const id of fileIds) {
      if (id.toLowerCase().endsWith(candLower)) return id;
    }
  }

  return null;
}
