export { computeShannonEntropy, averageSectionEntropy } from './entropy';
export { inspectPeBuffer, type PeInspectionResult } from './pe-reader';
export { extractPeImports } from './pe-imports';
export {
  CAPABILITY_LABELS,
  classifyDllCapability,
  summarizeCapabilities,
} from './native-capabilities';
export { buildNativeBinaryGraph } from './native-graph-builder';
export { materializeBinaryWorkspace } from './workspace-materializer';
export {
  exportWorkspaceToZip,
  QUARANTINED_EXTENSIONS,
  type WorkspaceZipResult,
} from './workspace-zip-exporter';
export { buildZipBuffer, crc32, type ZipEntry } from './zip-writer';
export { detectBinaryTechnology, type TechDetectionResult } from './tech-detector';
export { scanBinaryStrings, type StringsScanResult } from './strings-scanner';
export { computeClonabilityRisk, type RiskScoringInput, type RiskScoringOutput } from './risk-scorer';
export { estimateReadabilityScore } from './readability';
export { buildBinaryAuditMarkdown } from './report-markdown';
export {
  extractRecoveredManifest,
  type ExtractedDependency,
  type ExtractedManifestSummary,
} from './manifest-extractor';
export { inspectBinary, type InspectBinaryOptions } from './inspect-binary';
export { electronAsarAdapter, extractAsarArchive, parseAsarHeader } from './adapters/asar-extractor';
export { dotnetIlspyAdapter } from './adapters/dotnet-adapter';
export type { AdapterExtractParams, BinaryAdapter } from './adapters/adapter-types';

