import * as fs from 'fs/promises';
import * as path from 'path';
import type {
  BinaryAuditMode,
  BinaryAuditReport,
  BinaryExtractionInfo,
} from '@analysoft/types';
import type { BinaryAdapter } from './adapters/adapter-types';
import { dotnetIlspyAdapter } from './adapters/dotnet-adapter';
import { electronAsarAdapter } from './adapters/asar-extractor';
import { averageSectionEntropy } from './entropy';
import { summarizeCapabilities } from './native-capabilities';
import { extractPeImports } from './pe-imports';
import { inspectPeBuffer } from './pe-reader';
import { estimateReadabilityScore } from './readability';
import { computeClonabilityRisk } from './risk-scorer';
import { scanBinaryStrings } from './strings-scanner';
import { detectBinaryTechnology } from './tech-detector';

export interface InspectBinaryOptions {
  binaryPath: string;
  mode: BinaryAuditMode;
  outputDir: string;
  ownershipConfirmed: boolean;
  adapters?: BinaryAdapter[];
}

const DEFAULT_ADAPTERS: BinaryAdapter[] = [electronAsarAdapter, dotnetIlspyAdapter];

function emptyExtraction(note: string): BinaryExtractionInfo {
  return {
    attempted: false,
    succeeded: false,
    adapter: null,
    toolUsed: null,
    extractedFilesCount: 0,
    outputPath: null,
    confidence: 'none',
    notes: [note],
  };
}

export async function inspectBinary(options: InspectBinaryOptions): Promise<BinaryAuditReport> {
  const { binaryPath, mode, outputDir, ownershipConfirmed } = options;
  if (!ownershipConfirmed) {
    throw new Error('Se requiere confirmación explícita de titularidad o autorización.');
  }

  const stat = await fs.stat(binaryPath);
  const buf = await fs.readFile(binaryPath);
  const pe = inspectPeBuffer(buf);
  const imports = pe.isValidPe ? extractPeImports(buf) : [];
  const capabilities = summarizeCapabilities(imports.map((i) => i.category));
  const tech = await detectBinaryTechnology(binaryPath, buf, pe);
  const strings = scanBinaryStrings(buf, pe.pdbPath);

  const adapters = options.adapters ?? DEFAULT_ADAPTERS;
  const adapter = adapters.find((a) => a.supports(tech.technology, tech.asarPath));
  const extraction = adapter
    ? await adapter.extract({ binaryPath, asarPath: tech.asarPath, outputDir })
    : emptyExtraction(`No hay adaptador automático de extracción para ${tech.technologyLabel}.`);

  const readabilityScore =
    extraction.succeeded && extraction.outputPath
      ? await estimateReadabilityScore(extraction.outputPath)
      : null;

  const risk = computeClonabilityRisk({
    technology: tech.technology,
    packerDetected: pe.packerDetected,
    isSigned: pe.hasSecuritySignature,
    pdbPath: pe.pdbPath,
    sections: pe.sections,
    findings: strings.findings,
    readabilityScore,
  });

  const report: BinaryAuditReport = {
    fileName: path.basename(binaryPath),
    fileSizeBytes: stat.size,
    analyzedAt: new Date().toISOString(),
    mode,
    technology: tech.technology,
    technologyLabel: tech.technologyLabel,
    technologySignals: tech.signals,
    packerDetected: pe.packerDetected,
    isSigned: pe.hasSecuritySignature,
    is64Bit: pe.is64Bit,
    pdbPath: pe.pdbPath,
    sections: pe.sections,
    averageEntropy: averageSectionEntropy(pe.sections),
    imports,
    capabilities,
    stringsSampleCount: strings.stringsSampleCount,
    findings: strings.findings,
    readabilityScore,
    clonabilityRiskScore: risk.clonabilityRiskScore,
    riskLevel: risk.riskLevel,
    recommendations: risk.recommendations,
    extraction,
  };

  if (extraction.succeeded && extraction.outputPath) {
    await fs.writeFile(
      path.join(extraction.outputPath, 'analysoft-binary-audit.json'),
      JSON.stringify({ ownershipConfirmed: true, report }, null, 2),
      'utf-8',
    );
  }

  return report;
}

