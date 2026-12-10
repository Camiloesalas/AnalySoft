#!/usr/bin/env node

import { Command } from 'commander';
import * as path from 'path';
import * as fs from 'fs';
import ora from 'ora';
import chalk from 'chalk';

import {
  calculateHealthScore,
  calculateOverallHealthScore,
  detectArchitecture,
  DEFAULT_WEIGHTS,
} from '@analysoft/core';
import { parseProject } from '@analysoft/parser-js-ts';
import type { ProjectGraph, AnalyzerConfig, ScoringWeights } from '@analysoft/types';
import { printCliSummary } from './reporter';
import {
  loadProjectConfig,
  detectCycles,
  resolveParentPackageJsonPaths,
  resolveProjectName,
  runFrameworkDetection,
} from './cli-helpers';

const pkg = JSON.parse(
  fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf-8'),
);

async function analyzeProject(projectPath: string): Promise<ProjectGraph> {
  const absPath = path.resolve(projectPath);
  if (!fs.existsSync(absPath) || !fs.statSync(absPath).isDirectory()) {
    throw new Error(`Project path does not exist or is not a directory: ${absPath}`);
  }

  const fileConfig = loadProjectConfig(absPath);
  const config: AnalyzerConfig = {
    ignore: fileConfig?.ignore ?? [],
    extendDefaults: fileConfig?.extendDefaults ?? true,
    layerOverrides: fileConfig?.layerOverrides ?? {},
    scoringWeights: fileConfig?.scoringWeights ?? {},
  };

  const weights: ScoringWeights = { ...DEFAULT_WEIGHTS, ...(config.scoringWeights ?? {}) };

  const { nodes, edges, parseErrors, packageJsonPaths: discovered } = await parseProject({
    projectRoot: absPath,
    additionalIgnore: config.ignore ?? [],
    extendDefaults: config.extendDefaults ?? true,
  });

  const packageJsonPaths = resolveParentPackageJsonPaths(absPath, discovered);

  detectCycles(nodes, edges);

  const detectedFrameworks = runFrameworkDetection(nodes, packageJsonPaths);

  for (const node of nodes) {
    if (node.frameworkRole === null) node.frameworkRole = 'unclassified';
    node.healthScore = calculateHealthScore(node, weights);
  }

  const uniqueScopes = [...new Set(nodes.map((n) => n.packageScope).filter(Boolean))] as string[];
  const { pattern: detectedArchitecture, confidence: architectureConfidence } = detectArchitecture(
    nodes,
    edges,
    uniqueScopes,
  );

  return {
    schemaVersion: '1.0.0',
    meta: {
      projectName: resolveProjectName(absPath, packageJsonPaths),
      generatedAt: new Date().toISOString(),
      detectedFrameworks,
      detectedArchitecture,
      architectureConfidence,
      overallHealthScore: calculateOverallHealthScore(nodes),
      parseErrors,
    },
    nodes,
    edges,
  };
}

const program = new Command();

program
  .name('analysoft')
  .description('AnalySoft — Software Architecture Analyzer CLI')
  .version(pkg.version);

program
  .command('analyze')
  .description('Analyze a project and display architecture health summary')
  .argument('<projectPath>', 'Path to the project root')
  .option('-o, --output <file>', 'Write full ProjectGraph JSON to file')
  .option('--json', 'Print the full ProjectGraph as JSON to stdout')
  .option('--min-health <score>', 'Minimum overall health score (exit code 1 if below)', '0')
  .option('--no-cycles', 'Fail (exit code 1) if circular dependencies are found')
  .action(async (projectPath: string, opts: any) => {
    const spinner = ora('Analyzing project...').start();
    try {
      const graph = await analyzeProject(projectPath);
      spinner.succeed('Analysis complete');
      if (opts.json) {
        console.log(JSON.stringify(graph, null, 2));
        return;
      }
      printCliSummary(graph, opts);
    } catch (err) {
      spinner.fail('Analysis failed');
      console.error(chalk.red(err instanceof Error ? err.message : String(err)));
      process.exit(1);
    }
  });

program.parse();
