import * as fs from 'fs/promises';
import * as path from 'path';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import {
  buildBinaryAuditMarkdown,
  buildNativeBinaryGraph,
  exportWorkspaceToZip,
  extractRecoveredManifest,
  inspectBinary,
  materializeBinaryWorkspace,
} from '@analysoft/binary-inspector';
import type { BinaryAuditMode, BinaryAuditReport, GraphNode, ProjectGraph } from '@analysoft/types';
import { AnalyzeService } from '../analyze/analyze.service';
import type { AnalyzeBinaryDto } from './binary.dto';
import {
  buildZipBaseName,
  createEphemeralWorkspaceDir,
  validateBinaryFilePath,
} from './binary-path.helper';

export interface ExportedBinaryZip {
  fileName: string;
  buffer: Buffer;
  filesIncluded: number;
  quarantinedCount: number;
}

async function persistReportDocuments(
  outputDir: string,
  report: BinaryAuditReport,
  markdown: string,
  nodes: GraphNode[],
): Promise<void> {
  await fs.mkdir(outputDir, { recursive: true });
  await fs.writeFile(path.join(outputDir, 'ANALYSOFT-BINARY-REPORT.md'), markdown, 'utf-8');
  await fs.writeFile(
    path.join(outputDir, 'analysoft-binary-audit.json'),
    JSON.stringify({ ownershipConfirmed: true, report, extractedNodes: nodes }, null, 2),
    'utf-8',
  );
}

@Injectable()
export class BinaryService {
  private readonly logger = new Logger(BinaryService.name);

  constructor(private readonly analyzeService: AnalyzeService) {}

  private assertConfirmedAndResolve(dto: AnalyzeBinaryDto): string {
    if (!dto.ownershipConfirmed) {
      throw new BadRequestException(
        'Debes confirmar titularidad o autorización explícita antes de analizar el binario.',
      );
    }
    return validateBinaryFilePath(dto.binaryPath);
  }

  private async runPipeline(
    realPath: string,
    mode: BinaryAuditMode,
    tmpDir: string,
  ): Promise<{ baseGraph: ProjectGraph; cleanReport: BinaryAuditReport; reportMarkdown: string }> {
    const extractDir = path.join(tmpDir, 'source');
    const report = await inspectBinary({
      binaryPath: realPath,
      mode,
      outputDir: extractDir,
      ownershipConfirmed: true,
    });

    const hasExtracted = report.extraction.succeeded && Boolean(report.extraction.outputPath);
    if (!hasExtracted) {
      await fs.rm(extractDir, { recursive: true, force: true }).catch(() => undefined);
    }

    const baseGraph = hasExtracted
      ? await this.analyzeService.analyzeTrustedDirectory(report.extraction.outputPath!, {
          extendDefaults: false,
          ignore: ['**/node_modules/**', '**/.git/**'],
        })
      : buildNativeBinaryGraph(report);
    const manifest = hasExtracted
      ? await extractRecoveredManifest(report.extraction.outputPath!)
      : undefined;

    const cleanReport: BinaryAuditReport = {
      ...report,
      extraction: { ...report.extraction, outputPath: null },
    };
    const reportMarkdown = buildBinaryAuditMarkdown(
      cleanReport,
      baseGraph.nodes,
      baseGraph.edges,
      manifest,
    );

    return { baseGraph, cleanReport, reportMarkdown };
  }

  private async cleanupTempDir(tmpDir: string): Promise<void> {
    try {
      await fs.rm(tmpDir, { recursive: true, force: true });
    } catch (err) {
      this.logger.warn(
        `Failed to remove ephemeral binary dir ${tmpDir}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  async analyzeBinary(dto: AnalyzeBinaryDto): Promise<ProjectGraph> {
    const realPath = this.assertConfirmedAndResolve(dto);
    const tmpDir = createEphemeralWorkspaceDir();
    this.logger.log(`Analyzing binary (${dto.mode}) in ephemeral sandbox: ${realPath}`);

    try {
      const { baseGraph, cleanReport, reportMarkdown } = await this.runPipeline(
        realPath,
        dto.mode,
        tmpDir,
      );
      return {
        ...baseGraph,
        meta: { ...baseGraph.meta, projectName: cleanReport.fileName },
        binaryAudit: { ...cleanReport, reportMarkdown, reportPath: null },
      };
    } finally {
      await this.cleanupTempDir(tmpDir);
    }
  }

  async exportBinaryWorkspaceZip(dto: AnalyzeBinaryDto): Promise<ExportedBinaryZip> {
    const realPath = this.assertConfirmedAndResolve(dto);
    const tmpDir = createEphemeralWorkspaceDir('analysoft-zip-');
    this.logger.log(`Exporting sanitized project ZIP (${dto.mode}): ${realPath}`);

    try {
      const { baseGraph, cleanReport, reportMarkdown } = await this.runPipeline(
        realPath,
        dto.mode,
        tmpDir,
      );
      await persistReportDocuments(tmpDir, cleanReport, reportMarkdown, baseGraph.nodes);
      await materializeBinaryWorkspace(tmpDir, cleanReport, baseGraph);

      const rootName = buildZipBaseName(realPath, dto.mode);
      const zipped = await exportWorkspaceToZip(tmpDir, rootName);
      return {
        fileName: `${rootName}.zip`,
        buffer: zipped.buffer,
        filesIncluded: zipped.filesIncluded,
        quarantinedCount: zipped.quarantinedFiles.length,
      };
    } finally {
      await this.cleanupTempDir(tmpDir);
    }
  }
}
