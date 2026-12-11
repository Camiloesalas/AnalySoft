export interface RustCodeSplit {
  productionCode: string;
  productionLoc: number;
  testLoc: number;
}

export interface RustFunctionCCSummary {
  maxFunctionCC: number;
  avgFunctionCC: number;
  highComplexityFunctionsCount: number;
  functionCount: number;
  totalFileCC: number;
}

const HIGH_CC_THRESHOLD = 15;

/**
 * Masks comments and string/char literals with spaces while preserving line breaks,
 * so brace matching, #[cfg(test)] detection, and branch counting never fire on strings/comments.
 */
export function stripRustCommentsAndStrings(source: string): string {
  const out: string[] = [];
  const len = source.length;
  let i = 0;

  while (i < len) {
    const ch = source[i];
    const next = i + 1 < len ? source[i + 1] : '';

    // Line comment
    if (ch === '/' && next === '/') {
      while (i < len && source[i] !== '\n') {
        out.push(' ');
        i++;
      }
      continue;
    }

    // Nested block comment /* ... */
    if (ch === '/' && next === '*') {
      let depth = 1;
      out.push(' ', ' ');
      i += 2;
      while (i < len && depth > 0) {
        if (source[i] === '/' && source[i + 1] === '*') {
          depth++;
          out.push(' ', ' ');
          i += 2;
        } else if (source[i] === '*' && source[i + 1] === '/') {
          depth--;
          out.push(' ', ' ');
          i += 2;
        } else {
          out.push(source[i] === '\n' ? '\n' : ' ');
          i++;
        }
      }
      continue;
    }

    // Raw string r#"..."# or br#"..."#
    if ((ch === 'r' || (ch === 'b' && next === 'r')) && (source[i + 1] === '#' || source[i + 1] === '"' || source[i + 2] === '#' || source[i + 2] === '"')) {
      let j = ch === 'b' ? i + 2 : i + 1;
      let hashes = 0;
      while (j < len && source[j] === '#') {
        hashes++;
        j++;
      }
      if (j < len && source[j] === '"') {
        for (let k = i; k <= j; k++) out.push(' ');
        i = j + 1;
        while (i < len) {
          if (source[i] === '"') {
            let closeHashes = 0;
            while (closeHashes < hashes && source[i + 1 + closeHashes] === '#') {
              closeHashes++;
            }
            if (closeHashes === hashes) {
              for (let k = 0; k <= hashes; k++) out.push(' ');
              i += hashes + 1;
              break;
            }
          }
          out.push(source[i] === '\n' ? '\n' : ' ');
          i++;
        }
        continue;
      }
    }

    // Standard string "..."
    if (ch === '"') {
      out.push(' ');
      i++;
      while (i < len) {
        if (source[i] === '\\' && i + 1 < len) {
          out.push(' ', source[i + 1] === '\n' ? '\n' : ' ');
          i += 2;
        } else if (source[i] === '"') {
          out.push(' ');
          i++;
          break;
        } else {
          out.push(source[i] === '\n' ? '\n' : ' ');
          i++;
        }
      }
      continue;
    }

    // Char literal 'a' or '\n' (avoid matching Rust lifetimes like 'a or 'static)
    if (ch === '\'') {
      if (source[i + 1] === '\\' && i + 3 < len) {
        const closeIdx = source.indexOf('\'', i + 2);
        if (closeIdx !== -1 && closeIdx - i <= 6 && !source.slice(i, closeIdx).includes('\n')) {
          for (let k = i; k <= closeIdx; k++) out.push(' ');
          i = closeIdx + 1;
          continue;
        }
      } else if (i + 2 < len && source[i + 2] === '\'' && source[i + 1] !== '\n') {
        out.push(' ', ' ', ' ');
        i += 3;
        continue;
      }
    }

    out.push(ch);
    i++;
  }

  return out.join('');
}

function findMatchingDelimiter(text: string, openIdx: number, openCh: string, closeCh: string): number {
  let depth = 0;
  for (let i = openIdx; i < text.length; i++) {
    if (text[i] === openCh) depth++;
    else if (text[i] === closeCh) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return text.length - 1;
}

const CFG_TEST_RE = /#\s*\[\s*cfg\s*\(\s*(?:test|all\s*\([^)]*\btest\b[^)]*\))\s*\)\s*\]/g;

/**
 * Separates #[cfg(test)] items/modules from production Rust code.
 */
export function splitRustTestCode(source: string): RustCodeSplit {
  const stripped = stripRustCommentsAndStrings(source);
  const testRanges: Array<[number, number]> = [];
  CFG_TEST_RE.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = CFG_TEST_RE.exec(stripped)) !== null) {
    const start = match.index;
    let cursor = match.index + match[0].length;

    // Skip whitespace and chained attributes #[...] attached to the same test item
    while (cursor < stripped.length) {
      while (cursor < stripped.length && /\s/.test(stripped[cursor])) cursor++;
      if (stripped[cursor] === '#' && stripped[cursor + 1] === '[') {
        cursor = findMatchingDelimiter(stripped, cursor + 1, '[', ']') + 1;
        continue;
      }
      break;
    }

    // Consume until either a top-level semicolon item or a braced block { ... }
    let end = cursor;
    let itemParen = 0;
    let itemBracket = 0;
    let itemAngle = 0;
    while (end < stripped.length) {
      const ch = stripped[end];
      if (ch === '(') itemParen++;
      else if (ch === ')' && itemParen > 0) itemParen--;
      else if (ch === '[') itemBracket++;
      else if (ch === ']' && itemBracket > 0) itemBracket--;
      else if (ch === '<' && itemParen === 0 && itemBracket === 0) itemAngle++;
      else if (ch === '>' && itemParen === 0 && itemBracket === 0 && itemAngle > 0) itemAngle--;
      else if (itemParen === 0 && itemBracket === 0 && itemAngle === 0 && (ch === '{' || ch === ';')) {
        break;
      }
      end++;
    }
    if (end < stripped.length && stripped[end] === '{') {
      end = findMatchingDelimiter(stripped, end, '{', '}') + 1;
    } else if (end < stripped.length && stripped[end] === ';') {
      end++;
    }

    testRanges.push([start, end]);
    CFG_TEST_RE.lastIndex = Math.max(CFG_TEST_RE.lastIndex, end);
  }

  if (testRanges.length === 0) {
    const lines = source.split('\n').length;
    return { productionCode: stripped, productionLoc: lines, testLoc: 0 };
  }

  // Build production-only stripped code and count production vs test lines
  let prodStripped = '';
  let prodRaw = '';
  let lastIdx = 0;
  let testCharSpans = '';

  for (const [start, end] of testRanges) {
    if (start > lastIdx) {
      prodStripped += stripped.slice(lastIdx, start);
      prodRaw += source.slice(lastIdx, start);
    }
    testCharSpans += source.slice(start, end) + '\n';
    lastIdx = Math.max(lastIdx, end);
  }
  if (lastIdx < source.length) {
    prodStripped += stripped.slice(lastIdx);
    prodRaw += source.slice(lastIdx);
  }

  const productionLoc = prodRaw.trim().length === 0 ? 0 : prodRaw.trimEnd().split('\n').length;
  const totalLines = source.split('\n').length;
  const testLoc = Math.max(
    testCharSpans.trim().length === 0 ? 0 : testCharSpans.trimEnd().split('\n').length,
    Math.max(0, totalLines - productionLoc),
  );

  return { productionCode: prodStripped, productionLoc, testLoc };
}

function countRustBranches(code: string): number {
  const kwMatches = code.match(/\b(?:if|for|while|loop)\b/g);
  const armMatches = code.match(/=>/g);
  const opMatches = code.match(/&&|\|\|/g);
  return (kwMatches?.length ?? 0) + (armMatches?.length ?? 0) + (opMatches?.length ?? 0);
}

const RUST_FN_RE =
  /(?:^|[^\w])(?:pub(?:\s*\([^)]*\))?\s+)?(?:default\s+)?(?:const\s+)?(?:async\s+)?(?:unsafe\s+)?fn\s+[A-Za-z_][A-Za-z0-9_]*/gm;

export function analyzeRustFunctionComplexity(prodStripped: string): RustFunctionCCSummary {
  const totalBranches = countRustBranches(prodStripped);
  const totalFileCC = 1 + totalBranches;
  const functionCCs: number[] = [];

  RUST_FN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = RUST_FN_RE.exec(prodStripped)) !== null) {
    let cursor = match.index + match[0].length;
    // Scan past generics, params, return type (including [T; N]), and where-clause to find body '{' or ';'
    let parenDepth = 0;
    let bracketDepth = 0;
    let angleDepth = 0;
    let bodyStart = -1;

    while (cursor < prodStripped.length) {
      const ch = prodStripped[cursor];
      if (ch === '(') parenDepth++;
      else if (ch === ')' && parenDepth > 0) parenDepth--;
      else if (ch === '[') bracketDepth++;
      else if (ch === ']' && bracketDepth > 0) bracketDepth--;
      else if (ch === '<' && parenDepth === 0 && bracketDepth === 0) angleDepth++;
      else if (ch === '>' && parenDepth === 0 && bracketDepth === 0 && angleDepth > 0) angleDepth--;
      else if (parenDepth === 0 && bracketDepth === 0 && angleDepth === 0) {
        if (ch === '{') {
          bodyStart = cursor;
          break;
        }
        if (ch === ';') break;
      }
      cursor++;
    }

    if (bodyStart === -1) continue;
    const bodyEnd = findMatchingDelimiter(prodStripped, bodyStart, '{', '}');
    const body = prodStripped.slice(bodyStart + 1, bodyEnd);
    functionCCs.push(1 + countRustBranches(body));
    RUST_FN_RE.lastIndex = bodyEnd + 1;
  }

  if (functionCCs.length === 0) {
    return {
      maxFunctionCC: Math.min(totalFileCC, 1 + totalBranches),
      avgFunctionCC: totalFileCC,
      highComplexityFunctionsCount: totalFileCC > HIGH_CC_THRESHOLD ? 1 : 0,
      functionCount: 0,
      totalFileCC,
    };
  }

  let maxFn = 1;
  let sum = 0;
  let highCount = 0;
  for (const cc of functionCCs) {
    if (cc > maxFn) maxFn = cc;
    sum += cc;
    if (cc > HIGH_CC_THRESHOLD) highCount++;
  }

  return {
    maxFunctionCC: maxFn,
    avgFunctionCC: Math.round((sum / functionCCs.length) * 10) / 10,
    highComplexityFunctionsCount: highCount,
    functionCount: functionCCs.length,
    totalFileCC,
  };
}

function expandUseTree(prefix: string, body: string, out: Set<string>): void {
  const trimmed = body.trim();
  if (!trimmed) return;

  // Split top-level comma-separated items respecting nested { ... }
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] === '{') depth++;
    else if (trimmed[i] === '}') depth--;
    else if (trimmed[i] === ',' && depth === 0) {
      parts.push(trimmed.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = trimmed.slice(start).trim();
  if (tail) parts.push(tail);

  for (const part of parts) {
    if (!part || part === '*') {
      if (prefix) out.add(prefix);
      continue;
    }
    const cleanPart = part.replace(/\s+as\s+[A-Za-z0-9_]+$/, '').trim();
    if (cleanPart === 'self') {
      if (prefix) out.add(prefix);
      continue;
    }
    const braceIdx = cleanPart.indexOf('{');
    if (braceIdx !== -1 && cleanPart.endsWith('}')) {
      const subPrefix = cleanPart.slice(0, braceIdx).replace(/::\s*$/, '').trim();
      const combined = [prefix, subPrefix].filter(Boolean).join('::');
      expandUseTree(combined, cleanPart.slice(braceIdx + 1, -1), out);
    } else {
      const combined = [prefix, cleanPart].filter(Boolean).join('::');
      if (combined) out.add(combined);
    }
  }
}

export function extractRustImports(prodStripped: string): string[] {
  const specs = new Set<string>();

  // 1. Collect declared child modules (`mod foo;` / `pub mod foo;`) without emitting edges;
  //    module declarations only register the module tree, not runtime dependencies.
  const declaredMods = new Set<string>();
  const modRe = /(?:^|[\n;{}])\s*(?:pub(?:\s*\([^)]*\))?\s+)?mod\s+([A-Za-z_][A-Za-z0-9_]*)\s*;/g;
  let modMatch: RegExpExecArray | null;
  while ((modMatch = modRe.exec(prodStripped)) !== null) {
    declaredMods.add(modMatch[1]);
  }

  // 2. Multi-line `use` / `pub use` statements ending with `;`
  const rawUseSpecs = new Set<string>();
  const useRe = /(?:^|[\n;{}])\s*(?:pub(?:\s*\([^)]*\))?\s+)?use\s+([^;]+);/g;
  let useMatch: RegExpExecArray | null;
  while ((useMatch = useRe.exec(prodStripped)) !== null) {
    const clause = useMatch[1].replace(/\s+/g, ' ').trim();
    expandUseTree('', clause, rawUseSpecs);
  }

  for (const spec of rawUseSpecs) {
    if (spec.startsWith('crate::') || spec.startsWith('super::') || spec.startsWith('self::')) {
      specs.add(spec);
    } else {
      const head = spec.split('::')[0];
      if (declaredMods.has(head)) {
        specs.add(`self::${spec}`);
      }
    }
  }

  // 3. Inline qualified references `crate::foo::bar`, `super::foo::bar`, `self::foo::bar`
  const refRe = /\b((?:crate|super|self)(?:::[A-Za-z_][A-Za-z0-9_]*)+)/g;
  let refMatch: RegExpExecArray | null;
  while ((refMatch = refRe.exec(prodStripped)) !== null) {
    specs.add(refMatch[1]);
  }

  // 4. Explicit inline calls/paths to a declared child module (`runtime::run(...)`)
  if (declaredMods.size > 0) {
    const childRefRe = /\b([A-Za-z_][A-Za-z0-9_]*)::([A-Za-z_][A-Za-z0-9_]*)/g;
    let childMatch: RegExpExecArray | null;
    while ((childMatch = childRefRe.exec(prodStripped)) !== null) {
      const [, modName, sym] = childMatch;
      if (declaredMods.has(modName)) {
        specs.add(`self::${modName}::${sym}`);
      }
    }
  }

  return [...specs];
}

