import chalk from 'chalk';
import * as path from 'path';
import * as fs from 'fs';
import type { ProjectGraph, GraphNode } from '@analysoft/types';
import {
  printCycleSection,
  printHeader,
  printHealthSummary,
  printParseErrors,
  printWorstFiles,
} from './reporter-sections';

function handleExitCodes(
  score: number,
  minHealth: number,
  cycleNodes: GraphNode[],
  noCycles: boolean,
): void {
  let exitCode = 0;
  if (minHealth > 0 && score < minHealth) {
    console.log(
      chalk.red.bold(`  ❌ FAILED: Overall health ${score} is below minimum threshold ${minHealth}`),
    );
    exitCode = 1;
  }
  if (noCycles && cycleNodes.length > 0) {
    console.log(
      chalk.red.bold(
        `  ❌ FAILED: ${cycleNodes.length} circular dependencies found (--no-cycles flag active)`,
      ),
    );
    exitCode = 1;
  }
  if (exitCode !== 0) process.exit(exitCode);
}

export function printCliSummary(graph: ProjectGraph, opts: Record<string, string | boolean | undefined>): void {
  const m = graph.meta;
  const greenCount = graph.nodes.filter((n) => n.healthScore >= 80).length;
  const yellowCount = graph.nodes.filter((n) => n.healthScore >= 50 && n.healthScore < 80).length;
  const redCount = graph.nodes.filter((n) => n.healthScore < 50).length;
  const cycleNodes = graph.nodes.filter((n) => n.metrics.cycleLength > 1);

  printHeader(
    m.projectName,
    m.detectedFrameworks,
    m.detectedArchitecture ?? null,
    m.architectureConfidence,
    m.generatedAt,
  );
  printHealthSummary(m.overallHealthScore, greenCount, yellowCount, redCount, graph.nodes.length);
  printCycleSection(cycleNodes);
  printWorstFiles(graph.nodes);
  printParseErrors(m.parseErrors, graph.nodes.length);

  if (typeof opts.output === 'string' && opts.output) {
    const outPath = path.resolve(opts.output);
    fs.writeFileSync(outPath, JSON.stringify(graph, null, 2), 'utf-8');
    console.log(chalk.green(`  ✅ ProjectGraph exported to: ${outPath}`));
    console.log('');
  }

  handleExitCodes(
    m.overallHealthScore,
    parseInt(String(opts.minHealth ?? '0'), 10),
    cycleNodes,
    opts.cycles === false,
  );
}
