import type Parser from 'tree-sitter';
import type { GraphEdge } from '@analysoft/types';
import { extractImportLocalBindings } from './ts-import-elision';

export interface RawImport {
  specifier: string;
  importedSymbols: string[];
  isDynamic: boolean;
  edgeType?: GraphEdge['type'];
  localBindings?: string[];
  hasSideEffectOnly?: boolean;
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

const TYPE_ANCESTOR_NODES = new Set([
  'type_alias_declaration',
  'interface_declaration',
  'type_annotation',
  'type_query',
  'type_arguments',
  'type_parameters',
  'ambient_declaration',
]);

function isInsideTypeContext(node: Parser.SyntaxNode): boolean {
  let cur = node.parent;
  while (cur) {
    if (TYPE_ANCESTOR_NODES.has(cur.type)) return true;
    if (
      (cur.type === 'as_expression' || cur.type === 'satisfies_expression') &&
      cur.namedChildren[0]?.id !== node.id
    ) {
      return true;
    }
    cur = cur.parent;
  }
  return false;
}

function isTypeOnlyImportOrExport(node: Parser.SyntaxNode): boolean {
  // Top-level `import type ...` or `export type ...` (including `export type *` where tree-sitter emits ERROR('type'))
  if (
    node.children.some(
      (c) => (!c.isNamed && c.type === 'type') || (c.type === 'ERROR' && c.text === 'type'),
    )
  ) {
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
      specifiers.every(
        (spec) => !spec.hasError && spec.children.some((c) => !c.isNamed && c.type === 'type'),
      )
    );
  }

  // `export { type A, type B } from '...'`
  if (node.type === 'export_statement') {
    const exportClause = node.namedChildren.find((c) => c.type === 'export_clause');
    if (!exportClause) return false;
    const specifiers = exportClause.namedChildren.filter((c) => c.type === 'export_specifier');
    return (
      specifiers.length > 0 &&
      specifiers.every(
        (spec) => !spec.hasError && spec.children.some((c) => !c.isNamed && c.type === 'type'),
      )
    );
  }

  return false;
}

export function extractImportSpecifier(node: Parser.SyntaxNode, rawImports: RawImport[]): void {
  if (node.type === 'import_statement' || node.type === 'export_statement') {
    const sourceNode = node.childForFieldName('source');
    if (sourceNode?.type === 'string') {
      const typeOnly = isTypeOnlyImportOrExport(node);
      const bindingInfo =
        !typeOnly && node.type === 'import_statement'
          ? extractImportLocalBindings(node)
          : undefined;
      rawImports.push({
        specifier: sourceNode.text.slice(1, -1),
        importedSymbols: [],
        isDynamic: false,
        edgeType: typeOnly ? 'type-import' : 'import',
        ...(bindingInfo
          ? {
              localBindings: bindingInfo.bindings,
              hasSideEffectOnly: bindingInfo.hasSideEffectOnly,
            }
          : {}),
      });
      return;
    }

    // TypeScript `import Foo = require('./foo')` (`import_require_clause`)
    const requireClause = node.namedChildren.find((c) => c.type === 'import_require_clause');
    const reqSource = requireClause?.namedChildren.find((c) => c.type === 'string');
    if (reqSource) {
      rawImports.push({
        specifier: reqSource.text.slice(1, -1),
        importedSymbols: [],
        isDynamic: false,
        edgeType: 'require',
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
    const isTypeQueryImport = isDynamic && isInsideTypeContext(node);
    rawImports.push({
      specifier: firstArg.text.slice(1, -1),
      importedSymbols: [],
      isDynamic: isTypeQueryImport ? false : isDynamic,
      edgeType: isTypeQueryImport ? 'type-import' : isDynamic ? 'dynamic-import' : 'require',
    });
  }
}
