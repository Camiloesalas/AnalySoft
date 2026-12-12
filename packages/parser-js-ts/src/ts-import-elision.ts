import type Parser from 'tree-sitter';
import type { RawImport } from './ast-extractors';

const NON_VALUE_SUBTREES = new Set([
  'import_statement',
  'type_alias_declaration',
  'interface_declaration',
  'implements_clause',
  'ambient_declaration',
  'type_query',
  'nested_type_identifier',
  'type_arguments',
  'type_parameters',
  'type_predicate_annotation',
  'asserts_annotation',
  'opting_type_annotation',
  'omitting_type_annotation',
  'function_signature',
  'abstract_method_signature',
]);

const CLASS_NODE_TYPES = new Set([
  'class_declaration',
  'abstract_class_declaration',
  'class',
]);

function hasDecoratorChild(node: Parser.SyntaxNode): boolean {
  return node.namedChildren.some((c) => c.type === 'decorator');
}

function hasPrecedingDecorator(node: Parser.SyntaxNode): boolean {
  let prev = node.previousNamedSibling;
  while (prev) {
    if (prev.type === 'decorator') return true;
    if (prev.type !== 'comment') return false;
    prev = prev.previousNamedSibling;
  }
  return false;
}

function isDecoratedClass(node: Parser.SyntaxNode): boolean {
  if (!CLASS_NODE_TYPES.has(node.type)) return false;
  if (hasDecoratorChild(node) || hasPrecedingDecorator(node)) return true;
  const parent = node.parent;
  return Boolean(parent?.type === 'export_statement' && hasDecoratorChild(parent));
}

function isDecoratedMethod(method: Parser.SyntaxNode): boolean {
  if (method.type !== 'method_definition') return false;
  return hasDecoratorChild(method) || hasPrecedingDecorator(method);
}

function hasAnyDecoratedParam(params: Parser.SyntaxNode | null): boolean {
  if (!params) return false;
  return params.namedChildren.some(
    (p) =>
      (p.type === 'required_parameter' || p.type === 'optional_parameter') &&
      hasDecoratorChild(p),
  );
}

function isDecoratedDiParameter(node: Parser.SyntaxNode, inDecoratedClass: boolean): boolean {
  if (node.type !== 'required_parameter' && node.type !== 'optional_parameter') return false;
  if (hasDecoratorChild(node)) return true;

  const params = node.parent;
  const method = params?.parent;
  if (method?.type !== 'method_definition') return false;

  const isConstructor = method.childForFieldName('name')?.text === 'constructor';
  if (isConstructor && inDecoratedClass) return true;
  if (isDecoratedMethod(method) || hasAnyDecoratedParam(params)) return true;
  return false;
}

function collectTypeIdentifiers(node: Parser.SyntaxNode, out: Set<string>): void {
  if (node.type === 'type_identifier' || node.type === 'identifier') {
    out.add(node.text);
  }
  for (const child of node.namedChildren) {
    collectTypeIdentifiers(child, out);
  }
}

function collectDecoratedMetadataTypes(
  node: Parser.SyntaxNode,
  inDecoratedClass: boolean,
  refs: Set<string>,
): void {
  // Decorated class field (`@Inject() private svc!: AlbumService;`, `@Column()`, `@Input()`)
  if (
    node.type === 'public_field_definition' &&
    (hasDecoratorChild(node) || hasPrecedingDecorator(node))
  ) {
    const typeAnn = node.namedChildren.find((c) => c.type === 'type_annotation');
    if (typeAnn) collectTypeIdentifiers(typeAnn, refs);
    return;
  }

  // Decorated method/accessor return type (`@Get() list(): UserDto {}`)
  if (isDecoratedMethod(node)) {
    const returnType = node.childForFieldName('return_type');
    if (returnType) collectTypeIdentifiers(returnType, refs);
    return;
  }

  // Constructor param in decorated class, or param of a decorated method / decorated param
  if (isDecoratedDiParameter(node, inDecoratedClass)) {
    const typeAnn = node.namedChildren.find((c) => c.type === 'type_annotation');
    if (typeAnn) collectTypeIdentifiers(typeAnn, refs);
  }
}

function isNonValueIdentifierPosition(node: Parser.SyntaxNode): boolean {
  const parent = node.parent;
  if (!parent) return false;
  if (parent.type === 'member_expression' && parent.childForFieldName('property')?.id === node.id) {
    return true;
  }
  if (parent.type === 'pair' && parent.childForFieldName('key')?.id === node.id) {
    return true;
  }
  if (
    (parent.type === 'jsx_opening_element' || parent.type === 'jsx_self_closing_element') &&
    parent.childForFieldName('name')?.id === node.id &&
    /^[a-z]/.test(node.text)
  ) {
    return true;
  }
  return false;
}

function walkRuntimeNode(
  node: Parser.SyntaxNode,
  inDecoratedClass: boolean,
  refs: Set<string>,
): void {
  if (NON_VALUE_SUBTREES.has(node.type)) return;

  if (node.type === 'export_statement') {
    if (node.children.some((c) => !c.isNamed && c.type === 'type')) return;
    if (node.childForFieldName('source')) return;
  }

  if (node.type === 'export_specifier') {
    if (node.children.some((c) => !c.isNamed && c.type === 'type')) return;
    const localName = node.childForFieldName('name');
    if (localName) refs.add(localName.text);
    return;
  }

  collectDecoratedMetadataTypes(node, inDecoratedClass, refs);

  if (node.type === 'type_annotation') return;

  if (node.type === 'as_expression' || node.type === 'satisfies_expression') {
    const expr = node.namedChildren[0];
    if (expr) walkRuntimeNode(expr, inDecoratedClass, refs);
    return;
  }

  if (
    (node.type === 'identifier' || node.type === 'shorthand_property_identifier') &&
    !isNonValueIdentifierPosition(node)
  ) {
    refs.add(node.text);
  }

  const nextDecorated = CLASS_NODE_TYPES.has(node.type)
    ? isDecoratedClass(node)
    : inDecoratedClass;

  for (const child of node.namedChildren) {
    walkRuntimeNode(child, nextDecorated, refs);
  }
}

/**
 * Collects identifier names referenced in runtime value positions (including JSX component tags
 * and decorated-class / decorated-member DI metadata emitted by `emitDecoratorMetadata`).
 */
export function collectRuntimeReferencedIdentifiers(root: Parser.SyntaxNode): Set<string> {
  const refs = new Set<string>();
  walkRuntimeNode(root, false, refs);
  return refs;
}

/**
 * Extracts local binding names introduced by a non-type-only ES `import_statement`.
 * Returns `hasSideEffectOnly: true` for bare `import './polyfill'` and `import {} from './polyfill'`.
 */
export function extractImportLocalBindings(node: Parser.SyntaxNode): {
  bindings: string[];
  hasSideEffectOnly: boolean;
} {
  if (node.type !== 'import_statement') {
    return { bindings: [], hasSideEffectOnly: false };
  }
  if (node.children.some((c) => !c.isNamed && c.type === 'type')) {
    return { bindings: [], hasSideEffectOnly: false };
  }

  const clause = node.namedChildren.find((c) => c.type === 'import_clause');
  if (!clause) {
    return { bindings: [], hasSideEffectOnly: true };
  }

  const bindings: string[] = [];
  let hasNamedImportSpecifier = false;
  let hasDefaultOrNamespace = false;

  for (const child of clause.namedChildren) {
    if (child.type === 'identifier') {
      hasDefaultOrNamespace = true;
      bindings.push(child.text);
    } else if (child.type === 'namespace_import') {
      hasDefaultOrNamespace = true;
      const id = child.namedChildren.find((c) => c.type === 'identifier');
      if (id) bindings.push(id.text);
    } else if (child.type === 'named_imports') {
      for (const spec of child.namedChildren) {
        if (spec.type !== 'import_specifier') continue;
        hasNamedImportSpecifier = true;
        if (spec.children.some((c) => !c.isNamed && c.type === 'type')) continue;
        const local = spec.childForFieldName('alias') ?? spec.childForFieldName('name');
        if (local) bindings.push(local.text);
      }
    }
  }

  const isEmptyNamedOnly = !hasDefaultOrNamespace && !hasNamedImportSpecifier;
  return { bindings, hasSideEffectOnly: isEmptyNamedOnly };
}

/**
 * Mirrors TypeScript compiler import elision without mutating inputs:
 * returns a new RawImport[] with unused-at-runtime ES `import` edges marked `'type-import'`.
 */
export function applyTsImportElision(
  root: Parser.SyntaxNode,
  rawImports: readonly RawImport[],
): RawImport[] {
  const hasCandidates = rawImports.some(
    (imp) =>
      imp.edgeType === 'import' &&
      !imp.hasSideEffectOnly &&
      imp.localBindings !== undefined &&
      imp.localBindings.length > 0,
  );
  if (!hasCandidates) return [...rawImports];

  const runtimeRefs = collectRuntimeReferencedIdentifiers(root);
  return rawImports.map((imp) => {
    if (
      imp.edgeType !== 'import' ||
      imp.hasSideEffectOnly ||
      !imp.localBindings ||
      imp.localBindings.length === 0
    ) {
      return imp;
    }
    const usedAtRuntime = imp.localBindings.some((name) => runtimeRefs.has(name));
    return usedAtRuntime ? imp : { ...imp, edgeType: 'type-import' as const };
  });
}
