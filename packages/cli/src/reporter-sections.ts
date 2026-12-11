import chalk from 'chalk';
import type { GraphNode } from '@analysoft/types';

function scoreColor(score: number) {
  if (score >= 80) return chalk.green;
  if (score >= 50) return chalk.yellow;
  return chalk.red;
}

export function printHeader(
  projectName: string,
  frameworks: string[],
  arch: string | null,
  confidence: number,
  generatedAt: string,
): void {
  console.log('');
  console.log(chalk.bold.cyan('  ╔════════════════════════════════════════════════╗'));
  console.log(
    chalk.bold.cyan('  ║') +
      chalk.bold.white(`  🏗️  AnalySoft — Architecture Report`) +
      chalk.bold.cyan('          ║'),
  );
  console.log(chalk.bold.cyan('  ╚════════════════════════════════════════════════╝'));
  console.log('');
  console.log(chalk.gray('  Project:       ') + chalk.white.bold(projectName));
  console.log(chalk.gray('  Frameworks:    ') + chalk.white(frameworks.join(', ') || 'none'));
  console.log(
    chalk.gray('  Architecture:  ') +
      chalk.white.bold(arch ?? 'unclassified') +
      chalk.gray(` (${confidence}% confidence)`),
  );
  console.log(chalk.gray('  Generated:     ') + chalk.white(generatedAt));
  console.log('');
}

export function printHealthSummary(
  score: number,
  green: number,
  yellow: number,
  red: number,
  total: number,
): void {
  console.log(chalk.gray('  Overall Health: ') + scoreColor(score).bold(`${score} / 100`));
  console.log('');
  console.log(chalk.gray('  ┌─────────────────────────────────────────────┐'));
  console.log(
    chalk.gray('  │ ') +
      chalk.green(`🟢 Sano (80+):    ${String(green).padStart(3)}`) +
      chalk.gray('  │ ') +
      chalk.yellow(`🟡 Riesgo (50-79): ${String(yellow).padStart(3)}`) +
      chalk.gray(' │'),
  );
  console.log(
    chalk.gray('  │ ') +
      chalk.red(`🔴 Crítico (<50): ${String(red).padStart(3)}`) +
      chalk.gray('  │ ') +
      chalk.gray(`   Total archivos: ${String(total).padStart(3)}`) +
      chalk.gray(' │'),
  );
  console.log(chalk.gray('  └─────────────────────────────────────────────┘'));
  console.log('');
}

export function printCycleSection(cycleNodes: GraphNode[]): void {
  if (cycleNodes.length === 0) return;
  console.log(chalk.red.bold(`  ⚠️  ${cycleNodes.length} archivo(s) en dependencias circulares:`));
  for (const n of cycleNodes) {
    console.log(chalk.red(`     • ${n.id} (ciclo de ${n.metrics.cycleLength} archivos)`));
  }
  console.log('');
}

export function printWorstFiles(nodes: GraphNode[]): void {
  const worst = [...nodes].sort((a, b) => a.healthScore - b.healthScore).slice(0, 5);
  if (worst.length === 0 || worst[0].healthScore >= 80) return;
  console.log(chalk.gray('  Archivos con menor salud:'));
  for (const n of worst) {
    console.log(
      `    ${scoreColor(n.healthScore)(String(n.healthScore).padStart(3))}  ${chalk.white(n.id)}  ${chalk.gray(
        `[${n.frameworkRole}, MaxFnCC=${n.metrics.maxFunctionCC ?? n.metrics.cyclomaticComplexity}]`,
      )}`,
    );
  }
  console.log('');
}

export function printParseErrors(errors: { file: string; reason: string }[], total: number): void {
  if (errors.length === 0) return;
  const rate = ((errors.length / (total + errors.length)) * 100).toFixed(1);
  console.log(chalk.yellow(`  ⚠️  ${errors.length} archivo(s) no se pudieron parsear (${rate}%)`));
  for (const pe of errors.slice(0, 5)) {
    console.log(chalk.yellow(`     • ${pe.file}: ${pe.reason}`));
  }
  console.log('');
}

