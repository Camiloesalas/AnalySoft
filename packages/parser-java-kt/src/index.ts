import Parser from 'tree-sitter';
import Java from 'tree-sitter-java';
import * as fs from 'fs';
import * as path from 'path';
import type { CcMeasurementMode, SupportedLanguage } from '@analysoft/types';

const javaParser = new Parser();
javaParser.setLanguage(Java);

const HIGH_CC_THRESHOLD = 15;
const JAVA_FUNCTION_NODES = new Set(['method_declaration', 'constructor_declaration', 'lambda_expression']);
const JAVA_BRANCH_NODES = new Set([
  'if_statement',
  'for_statement',
  'enhanced_for_statement',
  'while_statement',
  'do_statement',
  'catch_clause',
  'ternary_expression',
  'switch_block_statement_group',
]);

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
  maxFunctionCC?: number;
  avgFunctionCC?: number;
  highComplexityFunctionsCount?: number;
  functionCount?: number;
  totalFileCC: number;
  ccMeasurementMode: CcMeasurementMode;
}

export function detectJavaKtLanguage(filePath: string): SupportedLanguage | null {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.java') return 'java';
  if (ext === '.kt' || ext === '.kts') return 'kt';
  return null;
}

function estimateKotlinTotalBranches(source: string): number {
  let branches = 0;
  for (const line of source.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('*')) continue;
    const kwMatches = trimmed.match(/\b(?:if|when|for|while|catch)\b/g);
    const opMatches = trimmed.match(/&&|\|\||\?:/g);
    branches += (kwMatches?.length ?? 0) + (opMatches?.length ?? 0);
  }
  return branches;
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
  const fnStack: number[] = [];
  const functionCCs: number[] = [];
  let topLevelCC = 1;
  let totalBranches = 0;
  let usedAst = false;

  if (language === 'java') {
    try {
      const bufferSize = Math.max(32 * 1024, source.length * 2);
      const tree = javaParser.parse(source, undefined, { bufferSize });
      usedAst = true;

      const traverse = (c: Parser.TreeCursor) => {
        const node = c.currentNode;
        const type = node.type;
        const isFn = JAVA_FUNCTION_NODES.has(type);
        if (isFn) fnStack.push(1);

        if (JAVA_BRANCH_NODES.has(type)) {
          totalBranches++;
          if (fnStack.length > 0) fnStack[fnStack.length - 1]++;
          else topLevelCC++;
        }

        if (type === 'import_declaration') {
          const match = node.text.match(/import\s+(?:static\s+)?([^;\n]+)/);
          if (match) {
            rawImports.push({ specifier: match[1].trim(), importedSymbols: [] });
          }
        }

        if (c.gotoFirstChild()) {
          traverse(c);
          while (c.gotoNextSibling()) traverse(c);
          c.gotoParent();
        }

        if (isFn) functionCCs.push(fnStack.pop()!);
      };

      traverse(tree.walk());
    } catch {
      // Fall back to regex import/branch scan below
    }
  }

  const importLines = source.match(/^import\s+([a-zA-Z0-9_.]+);?/gm);
  if (importLines) {
    for (const line of importLines) {
      const specifier = line.replace(/^import\s+/, '').replace(/;$/, '').trim();
      if (!rawImports.some((i) => i.specifier === specifier)) {
        rawImports.push({ specifier, importedSymbols: [] });
      }
    }
  }

  const id = path.relative(projectRoot, absolutePath).replace(/\\/g, '/');
  const loc = source.split('\n').length;

  if (!usedAst) {
    const totalFileCC = 1 + estimateKotlinTotalBranches(source);
    return {
      id,
      absolutePath,
      language,
      loc,
      rawImports,
      cyclomaticComplexity: totalFileCC,
      totalFileCC,
      ccMeasurementMode: 'fallback-density',
    };
  }

  const totalFileCC = 1 + totalBranches;
  const maxFunctionCC = functionCCs.length > 0
    ? Math.max(topLevelCC > 1 ? topLevelCC : 1, ...functionCCs)
    : Math.max(1, topLevelCC);
  const avgFunctionCC = functionCCs.length > 0
    ? Math.round((functionCCs.reduce((a, b) => a + b, 0) / functionCCs.length) * 10) / 10
    : maxFunctionCC;
  const highComplexityFunctionsCount = functionCCs.length > 0
    ? functionCCs.filter((cc) => cc > HIGH_CC_THRESHOLD).length + (topLevelCC > HIGH_CC_THRESHOLD ? 1 : 0)
    : (maxFunctionCC > HIGH_CC_THRESHOLD ? 1 : 0);

  return {
    id,
    absolutePath,
    language,
    loc,
    rawImports,
    cyclomaticComplexity: maxFunctionCC,
    maxFunctionCC,
    avgFunctionCC,
    highComplexityFunctionsCount,
    functionCount: functionCCs.length,
    totalFileCC,
    ccMeasurementMode: 'ast-function',
  };
}

export function resolveJavaKtImport(specifier: string, fileIds: Set<string>): string | null {
  const pathLike = specifier.replace(/\./g, '/').trim();
  if (!pathLike) return null;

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
  }

  for (const cand of candidates) {
    const candLower = cand.toLowerCase();
    const suffixed = `/${candLower}`;
    for (const id of fileIds) {
      const lower = id.toLowerCase();
      if (lower === candLower || lower.endsWith(suffixed)) return id;
    }
  }

  return null;
}
