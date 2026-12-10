import { Injectable, Logger } from '@nestjs/common';
import {
  calculateHealthScore,
  calculateOverallHealthScore,
  detectArchitecture,
  DEFAULT_WEIGHTS,
} from '@analysoft/core';
import { parseProject } from '@analysoft/parser-js-ts';
import type {
  GraphEdge,
  GraphNode,
  ParseError,
  ProjectFileEntry,
  ProjectGraph,
  ScoringWeights,
} from '@analysoft/types';
import { AnalyzeDto } from './analyze.dto';
import { PrismaService } from '../prisma/prisma.service';
import { FrameworkDetectorService } from './framework-detector.service';
import {
  validateAndSandboxPath,
  countTotalFiles,
  detectGraphCycles,
} from './analyze-helpers';
import {
  applyLayerOverrides,
  buildMassiveProjectStub,
  buildMergedConfig,
  resolveParentPackages,
  resolveProjectName,
} from './helpers/analyze-pipeline.helpers';

@Injectable()
export class AnalyzeService {
  private readonly logger = new Logger(AnalyzeService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly frameworkDetector: FrameworkDetectorService,
  ) {}

  private resolveMassiveThreshold(): number {
    const parsed = Number.parseInt(process.env.MASSIVE_PROJECT_THRESHOLD ?? '25000', 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 25000;
  }

  async analyze(dto: AnalyzeDto): Promise<ProjectGraph> {
    const normalizedPath = validateAndSandboxPath(dto.projectPath, this.logger);
    return this.runAnalysis(normalizedPath, dto.config, dto.userId);
  }

  /**
   * Internal entrypoint for server-created ephemeral directories (e.g. binary extraction)
   * that live in os.tmpdir() outside ALLOWED_BASE_PATH.
   */
  async analyzeTrustedDirectory(
    dirPath: string,
    config?: AnalyzeDto['config'],
  ): Promise<ProjectGraph> {
    return this.runAnalysis(dirPath, config, undefined);
  }

  private async runAnalysis(
    normalizedPath: string,
    config?: AnalyzeDto['config'],
    userId?: string,
  ): Promise<ProjectGraph> {
    const totalFilesCount = countTotalFiles(normalizedPath);
    const threshold = this.resolveMassiveThreshold();

    if (totalFilesCount > threshold && !userId) {
      this.logger.warn(`Project ${normalizedPath} exceeds threshold (${totalFilesCount} files)`);
      return buildMassiveProjectStub(normalizedPath, totalFilesCount, threshold);
    }

    this.logger.log(`Starting analysis of: ${normalizedPath} (${totalFilesCount} files)`);
    const mergedConfig = buildMergedConfig(normalizedPath, this.logger, config);
    const weights: ScoringWeights = { ...DEFAULT_WEIGHTS, ...(mergedConfig.scoringWeights ?? {}) };

    const { nodes, edges, parseErrors, packageJsonPaths, projectFiles } = await parseProject({
      projectRoot: normalizedPath,
      additionalIgnore: mergedConfig.ignore ?? [],
      extendDefaults: mergedConfig.extendDefaults ?? true,
    });

    this.logger.log(`Parsed ${nodes.length} files and discovered ${edges.length} edges`);
    resolveParentPackages(normalizedPath, packageJsonPaths);
    detectGraphCycles(nodes, edges);

    const detectedFrameworks = this.frameworkDetector.detectFrameworks(nodes, packageJsonPaths);
    applyLayerOverrides(nodes, mergedConfig.layerOverrides);
    for (const node of nodes) {
      node.healthScore = calculateHealthScore(node, weights);
    }

    const resultGraph = this.buildProjectGraph(
      nodes,
      edges,
      parseErrors,
      packageJsonPaths,
      normalizedPath,
      detectedFrameworks,
      projectFiles,
    );

    if (userId && process.env.DATABASE_URL) {
      await this.persistAnalysis(userId, totalFilesCount, threshold, detectedFrameworks, resultGraph);
    }

    return resultGraph;
  }

  private buildProjectGraph(
    nodes: GraphNode[],
    edges: GraphEdge[],
    parseErrors: ParseError[],
    packageJsonPaths: string[],
    projectPath: string,
    detectedFrameworks: string[],
    projectFiles: ProjectFileEntry[],
  ): ProjectGraph {
    const uniqueScopes = [...new Set(nodes.map((n) => n.packageScope).filter(Boolean))] as string[];
    const { pattern: detectedArchitecture, confidence: architectureConfidence } = detectArchitecture(
      nodes,
      edges,
      uniqueScopes,
    );

    return {
      schemaVersion: '1.0.0',
      meta: {
        projectName: resolveProjectName(projectPath, packageJsonPaths),
        generatedAt: new Date().toISOString(),
        detectedFrameworks: [...new Set(detectedFrameworks)],
        detectedArchitecture,
        architectureConfidence,
        overallHealthScore: calculateOverallHealthScore(nodes),
        parseErrors,
      },
      nodes,
      edges,
      projectFiles,
    };
  }

  private async persistAnalysis(
    userId: string,
    totalFilesCount: number,
    threshold: number,
    detectedFrameworks: string[],
    resultGraph: ProjectGraph,
  ): Promise<void> {
    try {
      const { nodes, edges, meta } = resultGraph;
      const totalLoc = nodes.reduce((sum, n) => sum + (n.loc ?? 0), 0);
      const project = await this.prisma.$transaction(async (tx) => {
        const created = await tx.project.create({
          data: {
            userId,
            name: meta.projectName,
            isMassive: totalFilesCount > threshold,
            fileCount: totalFilesCount,
            primaryLang: nodes[0]?.language ?? 'TypeScript',
          },
        });
        await tx.analysis.create({
          data: {
            projectId: created.id,
            schemaVersion: '1.0.0',
            status: 'COMPLETED',
            detectedFrameworks: [...new Set(detectedFrameworks)],
            detectedArchitecture: (meta.detectedArchitecture ?? 'unclassified') as never,
            architectureConfidence: meta.architectureConfidence,
            overallHealthScore: meta.overallHealthScore,
            totalLoc,
            totalNodes: nodes.length,
            totalEdges: edges.length,
            graphData: resultGraph as never,
          },
        });
        return created;
      });
      this.logger.log(`Persisted analysis for user ${userId} (Project ID: ${project.id})`);
    } catch (dbErr) {
      const msg = dbErr instanceof Error ? dbErr.message : String(dbErr);
      this.logger.error(`Failed to persist analysis (${resultGraph.meta.projectName}, user=${userId}): ${msg}`);
    }
  }
}
