import Parser from 'tree-sitter';
import Java from 'tree-sitter-java';
import * as fs from 'fs';
import * as path from 'path';
import type { SupportedLanguage } from '@analysoft/types';

const javaParser = new Parser();
javaParser.setLanguage(Java);

export interface RawJavaKtImport {
  specifier: string;
  importedSymbols: string[];
}

export interface ParsedJavaKtFile {
  id: string;
  absolutePath: string;
  language: SupportedLanguage;
  loc: number;
  rawImports: RawJavaKtImport[];
  cyclomaticComplexity: number;
}

export function detectJavaKtLanguage(filePath: string): SupportedLanguage | null {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.java') return 'java';
  if (ext === '.kt' || ext === '.kts') return 'kt';
  return null;
}

export function parseJavaKtFile(absolutePath: string, projectRoot: string): ParsedJavaKtFile | null {
  const language = detectJavaKtLanguage(absolutePath);
  if (!language) return null;

  let source: string;
  try {
    source = fs.readFileSync(absolutePath, 'utf-8');
  } catch {
    return null;
  }

  const rawImports: RawJavaKtImport[] = [];
  let cyclomaticComplexity = 1;

  if (language === 'java') {
    let tree: Parser.Tree;
    try {
      tree = javaParser.parse(source);
      const cursor = tree.walk();

      const traverse = (c: Parser.TreeCursor) => {
        const node = c.currentNode;
        const type = node.type;

        if (['if_statement', 'for_statement', 'while_statement', 'catch_clause', 'ternary_expression'].includes(type)) {
          cyclomaticComplexity++;
        }

        if (type === 'import_declaration') {
          const text = node.text;
          const match = text.match(/import\s+(?:static\s+)?([^;\n]+)/);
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
    } catch {
      // Fallback below
    }
  }

  // Fallback regex scan for import statements if AST missed any
  const importLines = source.match(/^import\s+([a-zA-Z0-9_.]+);?/gm);
  if (importLines) {
    for (const line of importLines) {
      const specifier = line.replace(/^import\s+/, '').replace(/;$/, '').trim();
      if (!rawImports.some(i => i.specifier === specifier)) {
        rawImports.push({ specifier, importedSymbols: [] });
      }
    }
  }

  const id = path.relative(projectRoot, absolutePath).replace(/\\/g, '/');
  const loc = source.split('\n').length;

  return {
    id,
    absolutePath,
    language,
    loc,
    rawImports,
    cyclomaticComplexity,
  };
}

/**
 * Resolves a Java/Kotlin import package specifier (e.g. com.example.service.UserService) to a file relative ID.
 */
export function resolveJavaKtImport(specifier: string, fileIds: Set<string>): string | null {
  // com.example.service.UserService -> com/example/service/UserService
  const pathLike = specifier.replace(/\./g, '/');

  const candidates = [
    `${pathLike}.java`,
    `${pathLike}.kt`,
    `src/main/java/${pathLike}.java`,
    `src/main/kotlin/${pathLike}.kt`,
    `app/src/main/java/${pathLike}.java`,
    `app/src/main/kotlin/${pathLike}.kt`,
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
