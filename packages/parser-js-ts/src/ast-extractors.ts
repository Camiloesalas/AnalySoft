import type Parser from 'tree-sitter';
import type { GraphEdge } from '@analysoft/types';

export interface RawImport {
  specifier: string;
  importedSymbols: string[];
  isDynamic: boolean;
  edgeType?: GraphEdge['type'];
}

function extractClauseExports(node: Parser.SyntaxNode, exports: string[]): void {
  for (const child of node.namedChildren) {
    if (child.type === 'export_clause') {
      for (const spec of child.namedChildren) {
        const alias = spec.childForFieldName('alias') ?? spec.childForFieldName('name');
        if (alias) exports.push(alias.text);
      }
    } else if (child.type === 'namespace_export') {
      const id = child.namedChildren[0];
      if (id) exports.push(id.text);
    }
  }
  if (node.childForFieldName('value')) exports.push('default');
}

export function extractExportName(node: Parser.SyntaxNode, exports: string[]): void {
  const declaration = node.childForFieldName('declaration');
  if (!declaration) {
    extractClauseExports(node, exports);
    return;
  }

  if (declaration.type === 'lexical_declaration' || declaration.type === 'variable_declaration') {
    for (const d of declaration.namedChildren) {
      if (d.type !== 'variable_declarator') continue;
      const nameNode = d.childForFieldName('name');
      if (nameNode) exports.push(nameNode.text);
    }
    return;
  }

  const nameNode = declaration.childForFieldName('name');
  if (nameNode) exports.push(nameNode.text);
}

function isTypeOnlyImportOrExport(node: Parser.SyntaxNode): boolean {
  // Top-level `import type ...` or `export type ...`
  if (node.children.some((c) => !c.isNamed && c.type === 'type')) {
    return true;
  }

  // `import { type A, type B } from '...'` with no default or namespace value binding
  if (node.type === 'import_statement') {
    const clause = node.namedChildren.find((c) => c.type === 'import_clause');
    if (!clause) return false;
    const namedImports = clause.namedChildren.find((c) => c.type === 'named_imports');
    if (!namedImports) return false;
    const hasValueBinding = clause.namedChildren.some(
      (c) => c.type === 'identifier' || c.type === 'namespace_import',
    );
    if (hasValueBinding) return false;
    const specifiers = namedImports.namedChildren.filter((c) => c.type === 'import_specifier');
    return (
      specifiers.length > 0 &&
      specifiers.every((spec) => spec.children.some((c) => !c.isNamed && c.type === 'type'))
    );
  }

  // `export { type A, type B } from '...'`
  if (node.type === 'export_statement') {
    const exportClause = node.namedChildren.find((c) => c.type === 'export_clause');
    if (!exportClause) return false;
    const specifiers = exportClause.namedChildren.filter((c) => c.type === 'export_specifier');
    return (
      specifiers.length > 0 &&
      specifiers.every((spec) => spec.children.some((c) => !c.isNamed && c.type === 'type'))
    );
  }

  return false;
}

export function extractImportSpecifier(node: Parser.SyntaxNode, rawImports: RawImport[]): void {
  if (node.type === 'import_statement' || node.type === 'export_statement') {
    const sourceNode = node.childForFieldName('source');
    if (sourceNode?.type === 'string') {
      const typeOnly = isTypeOnlyImportOrExport(node);
      rawImports.push({
        specifier: sourceNode.text.slice(1, -1),
        importedSymbols: [],
        isDynamic: false,
        edgeType: typeOnly ? 'type-import' : 'import',
      });
    }
    return;
  }

  if (node.type !== 'call_expression') return;
  const fnNode = node.childForFieldName('function');
  if (!fnNode || (fnNode.text !== 'require' && fnNode.type !== 'import')) return;

  const firstArg = node.childForFieldName('arguments')?.namedChildren[0];
  if (firstArg?.type === 'string') {
    const isDynamic = fnNode.type === 'import';
    rawImports.push({
      specifier: firstArg.text.slice(1, -1),
      importedSymbols: [],
      isDynamic,
      edgeType: isDynamic ? 'dynamic-import' : 'require',
    });
  }
}
