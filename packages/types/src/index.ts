// AnalySoft — Shared Type Contracts (ProjectGraph schema v1.0.0)

// Language registry
export type SupportedLanguage =
  | 'ts'
  | 'tsx'
  | 'js'
  | 'jsx'
  | 'php'
  | 'java'
  | 'kt'
  | 'py'
  | 'go'
  | 'cs'
  | 'rb'
  | 'swift'
  | 'rs';

// Architecture patterns
export type ArchitecturePattern =
  | 'layered'
  | 'hexagonal'
  | 'microservices'
  | 'spaghetti'
  | 'unclassified'
  | `hybrid:${string}`;

// Framework roles
// Next.js
export type NextjsFrameworkRole =
  | 'page'
  | 'layout'
  | 'api-route'
  | 'boundary'
  | 'middleware'
  | 'component'
  | 'hook'
  | 'util'
  | 'service'
  | 'unclassified';

// NestJS
export type NestjsFrameworkRole =
  | 'bootstrap'
  | 'module'
  | 'controller'
  | 'service'
  | 'repository'
  | 'entity'
  | 'dto'
  | 'guard'
  | 'interceptor'
  | 'pipe'
  | 'filter'
  | 'strategy'
  | 'unclassified';

export type FrameworkRole = NextjsFrameworkRole | NestjsFrameworkRole | string;

// Layer classification
export type ArchitectureLayer =
  | 'presentation'
  | 'application'
  | 'domain'
  | 'infrastructure'
  | null;

// Graph node
export interface GraphNode {
  /** Relative path from project root — unique identifier */
  id: string;
  language: SupportedLanguage;
  /** Null until a framework detector runs */
  frameworkRole: FrameworkRole | null;
  /** Lines of production code */
  loc: number;
  /** Inline test lines excluded from production LOC (e.g. Rust #[cfg(test)] blocks) */
  testLoc?: number;
  exports: string[];
  metrics: NodeMetrics;
  /** 0–100, higher is healthier */
  healthScore: number;
  /** Null until a framework detector runs */
  layer: ArchitectureLayer;
  /** Path to the nearest package.json — used for monorepo grouping */
  packageScope: string | null;
}

export type CcMeasurementMode = 'ast-function' | 'heuristic-function' | 'fallback-density';

export interface NodeMetrics {
  /** Number of production modules that import this node */
  fanIn: number;
  /** Number of modules this node imports */
  fanOut: number;
  /** Distinct production files importing this node (used for coupling & God Object rules) */
  productionDependents?: number;
  /** Distinct test files importing this node (informational only; excluded from God Object rules) */
  testDependents?: number;
  /**
   * Primary McCabe cyclomatic complexity for scoring:
   * equals maxFunctionCC when function boundaries are parsed, or totalFileCC in fallback-density mode.
   */
  cyclomaticComplexity: number;
  /** Highest cyclomatic complexity of any single function/method in the file */
  maxFunctionCC?: number;
  /** Average cyclomatic complexity across detected functions in the file */
  avgFunctionCC?: number;
  /** Number of individual functions with CC > 15 */
  highComplexityFunctionsCount?: number;
  /** Number of functions/methods detected in the file */
  functionCount?: number;
  /** Whole-file summed cyclomatic complexity (informational) */
  totalFileCC?: number;
  /** How cyclomatic complexity was measured for this file */
  ccMeasurementMode?: CcMeasurementMode;
  /**
   * Size of the Strongly Connected Component (SCC) this node belongs to.
   * cycleLength === 1 means the node is NOT in any cycle.
   * cycleLength > 1 means it participates in a cycle of that many files.
   */
  cycleLength: number;
}

// Graph edge
export interface GraphEdge {
  source: string;
  target: string;
  type: 'import' | 'require' | 'dynamic-import' | 'type-import';
  importedSymbols: string[];
  /** True if this specific edge is part of a circular dependency */
  isCircular: boolean;
}

// Parse errors
export interface ParseError {
  file: string;
  reason: string;
}

// Project file tree entry (IDE-mirroring structure)
export type ProjectFileKind = 'code' | 'test' | 'config' | 'doc' | 'data' | 'asset' | 'other';

export interface ProjectFileEntry {
  /** Relative POSIX path from project root */
  path: string;
  /** Semantic category for display in the structure explorer */
  kind: ProjectFileKind;
}

// ProjectGraph — main contract
export interface ProjectGraph {
  /**
   * Semver of this contract.
   * - Patch: internal fixes, no field changes
   * - Minor: new optional fields added (backwards compatible)
   * - Major: fields removed or renamed (breaking)
   */
  schemaVersion: '1.0.0';
  meta: ProjectMeta;
  nodes: GraphNode[];
  edges: GraphEdge[];
  /** Complete workspace file listing (config, docs, tests, assets, etc.) mirroring the IDE explorer */
  projectFiles?: ProjectFileEntry[];
  /** Present when the graph was generated from a compiled executable (.exe / .dll / .asar) */
  binaryAudit?: BinaryAuditReport;
}

export interface ProjectMeta {
  projectName: string;
  /** ISO 8601 timestamp */
  generatedAt: string;
  detectedFrameworks: string[];
  detectedArchitecture: ArchitecturePattern | null;
  /** 0–100 confidence score for the detected architecture */
  architectureConfidence: number;
  /** Weighted average of node healthScores, weighted by loc */
  overallHealthScore: number;
  parseErrors: ParseError[];
}

// Analyzer configuration (.analyzerrc.json)
export interface AnalyzerConfig {
  /** Additional ignore globs — merged with defaults, not replacing them */
  ignore?: string[];
  /** If false, only the declared globs are used (no defaults) */
  extendDefaults?: boolean;
  /** glob → layer overrides, takes priority over detector table */
  layerOverrides?: Record<string, string>;
  scoringWeights?: Partial<ScoringWeights>;
}

export interface ScoringWeights {
  /** Multiplier for cyclomatic complexity (default: 1.5) */
  complexityMultiplier: number;
  /** Max penalty from complexity (default: 40) */
  complexityCap: number;
  /** Base penalty for being in a cycle (default: 15) */
  circularBase: number;
  /** Additional penalty per file in the cycle (default: 5) */
  circularStep: number;
  /** Max penalty from circular deps (default: 35) */
  circularCap: number;
  /** Multiplier for generic fanIn coupling (default: 2) */
  fanInMultiplier: number;
  /** Max penalty from generic fanIn (default: 20) */
  fanInCap: number;
  /** Penalty for god objects: loc > 300 && fanIn > 10 (default: 15) */
  godObjectPenalty: number;
  /** Penalty for domain layer instability: layer=domain && fanIn > 15 (default: 20) */
  domainInstabilityPenalty: number;
}

// API request/response DTOs
export interface AnalyzeRequest {
  /** Absolute path to the project root */
  projectPath: string;
  config?: AnalyzerConfig;
}

export interface AnalyzeResponse {
  success: boolean;
  data?: ProjectGraph;
  error?: string;
}

export interface HealthResponse {
  status: 'ok';
  version: string;
  timestamp: string;
}

// Binary / executable audit contracts
export type BinaryTechnology =
  | 'dotnet'
  | 'electron'
  | 'java'
  | 'python-pyinstaller'
  | 'go'
  | 'rust'
  | 'native'
  | 'unknown';

export type BinaryAuditMode = 'audit' | 'recover';

export type BinaryRiskLevel = 'low' | 'medium' | 'high' | 'critical';

export interface PeSectionInfo {
  name: string;
  virtualSize: number;
  rawSize: number;
  entropy: number;
  isExecutable: boolean;
  isHighEntropy: boolean;
}

export type NativeCapabilityCategory =
  | 'ui'
  | 'network'
  | 'filesystem'
  | 'registry'
  | 'crypto'
  | 'process'
  | 'system';

export interface PeImportEntry {
  dll: string;
  functions: string[];
  category: NativeCapabilityCategory;
}

export interface BinarySecretFinding {
  kind: 'api-key' | 'connection-string' | 'private-key' | 'internal-url' | 'pdb-path';
  label: string;
  preview: string;
  severity: 'medium' | 'high' | 'critical';
}

export interface BinaryRecommendation {
  id: string;
  priority: 'high' | 'medium' | 'low';
  title: string;
  detail: string;
}

export interface BinaryExtractionInfo {
  attempted: boolean;
  succeeded: boolean;
  adapter: string | null;
  toolUsed: string | null;
  extractedFilesCount: number;
  outputPath: string | null;
  confidence: 'high' | 'medium' | 'low' | 'none';
  notes: string[];
}

export interface BinaryAuditReport {
  fileName: string;
  fileSizeBytes: number;
  analyzedAt: string;
  mode: BinaryAuditMode;
  technology: BinaryTechnology;
  technologyLabel: string;
  technologySignals: string[];
  packerDetected: string | null;
  isSigned: boolean;
  is64Bit: boolean;
  pdbPath: string | null;
  sections: PeSectionInfo[];
  averageEntropy: number;
  imports?: PeImportEntry[];
  capabilities?: string[];
  stringsSampleCount: number;
  findings: BinarySecretFinding[];
  readabilityScore: number | null;
  /** 0–100: higher means easier to clone/reverse-engineer */
  clonabilityRiskScore: number;
  riskLevel: BinaryRiskLevel;
  recommendations: BinaryRecommendation[];
  extraction: BinaryExtractionInfo;
  /** Ready-to-save Markdown document summarizing the audit and extracted inventory */
  reportMarkdown?: string;
  /** Local disk path where ANALYSOFT-BINARY-REPORT.md was saved (in recover mode) */
  reportPath?: string | null;
}

export interface AnalyzeBinaryRequest {
  binaryPath: string;
  mode: BinaryAuditMode;
  ownershipConfirmed: boolean;
  outputDir?: string;
}
