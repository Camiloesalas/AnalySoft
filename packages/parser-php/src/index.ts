import Parser from 'tree-sitter';
import PHP from 'tree-sitter-php';
import * as fs from 'fs';
import * as path from 'path';
import type { GraphNode, GraphEdge, ParseError } from '@analysoft/types';

const phpParser = new Parser();
phpParser.setLanguage(PHP.php);

export interface RawPhpImport {
  specifier: string;
  importedSymbols: string[];
}

export interface ParsedPhpFile {
  id: string;
  absolutePath: string;
  loc: number;
  rawImports: RawPhpImport[];
  cyclomaticComplexity: number;
}

export function parsePhpFile(absolutePath: string, projectRoot: string): ParsedPhpFile | null {
  let source: string;
  try {
    source = fs.readFileSync(absolutePath, 'utf-8');
  } catch {
    return null;
  }

  let tree: Parser.Tree;
  try {
    tree = phpParser.parse(source);
  } catch {
    return null;
  }

  const rawImports: RawPhpImport[] = [];
  let cyclomaticComplexity = 1;

  const cursor = tree.walk();

  const traverse = (c: Parser.TreeCursor) => {
    const node = c.currentNode;
    const type = node.type;

    // Cyclomatic complexity in PHP
    if (['if_statement', 'for_statement', 'foreach_statement', 'while_statement', 'catch_clause', 'conditional_expression'].includes(type)) {
      cyclomaticComplexity++;
    }

    // PHP 'use' statements (e.g., use App\Services\UserService;)
    if (type === 'namespace_use_declaration' || type === 'use_declaration') {
      const text = node.text;
      // Regex match use clauses
      const matches = text.match(/use\s+([^;]+);/g);
      if (matches) {
        for (const m of matches) {
          const specifier = m.replace(/^use\s+/, '').replace(/;$/, '').trim();
          rawImports.push({ specifier, importedSymbols: [] });
        }
      }
    }

    // PHP require/include
    if (type === 'include_expression' || type === 'require_expression' || type === 'include_once_expression' || type === 'require_once_expression') {
      const text = node.text;
      const match = text.match(/(?:require|include)(?:_once)?\s*\(?['"]([^'"]+)['"]\)?/);
      if (match) {
        rawImports.push({ specifier: match[1], importedSymbols: [] });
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

  const id = path.relative(projectRoot, absolutePath).replace(/\\/g, '/');
  const loc = source.split('\n').length;

  return {
    id,
    absolutePath,
    loc,
    rawImports,
    cyclomaticComplexity,
  };
}

/**
 * Resolves a PHP namespace specifier (e.g., App\Services\UserService) to a file relative ID (e.g., app/Services/UserService.php).
 */
export function resolvePhpNamespace(specifier: string, projectRoot: string, fileIds: Set<string>): string | null {
  // App\Services\UserService -> app/Services/UserService.php
  let normalized = specifier.replace(/\\/g, '/');

  // Common PSR-4 mapping: App/ -> app/
  if (normalized.startsWith('App/')) {
    normalized = 'app/' + normalized.slice(4);
  }

  const candidate = normalized.endsWith('.php') ? normalized : `${normalized}.php`;

  if (fileIds.has(candidate)) {
    return candidate;
  }

  // Case-insensitive fallback lookup
  const candidateLower = candidate.toLowerCase();
  for (const id of fileIds) {
    if (id.toLowerCase() === candidateLower) {
      return id;
    }
  }

  return null;
}
