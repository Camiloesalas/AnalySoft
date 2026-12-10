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

export function extractImportSpecifier(node: Parser.SyntaxNode, rawImports: RawImport[]): void {
  if (node.type === 'import_statement' || node.type === 'export_statement') {
    const sourceNode = node.childForFieldName('source');
    if (sourceNode?.type === 'string') {
      rawImports.push({
        specifier: sourceNode.text.slice(1, -1),
        importedSymbols: [],
        isDynamic: false,
        edgeType: 'import',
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
