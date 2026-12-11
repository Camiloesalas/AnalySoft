import React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import type { ProjectGraph } from '@analysoft/types';
import { MetricsPanel, formatArchitectureDisplay } from '../MetricsPanel';

afterEach(() => cleanup());

function makeSampleGraph(
  pattern: ProjectGraph['meta']['detectedArchitecture'],
  confidence: number,
): ProjectGraph {
  return {
    schemaVersion: '1.0.0',
    meta: {
      projectName: 'cli-tooling',
      generatedAt: '2026-12-10T00:00:00.000Z',
      detectedFrameworks: ['rust-std'],
      detectedArchitecture: pattern,
      architectureConfidence: confidence,
      overallHealthScore: 92,
      parseErrors: [],
    },
    nodes: [
      {
        id: 'src/cli/main.rs',
        language: 'rs',
        frameworkRole: 'cli',
        loc: 90,
        exports: [],
        healthScore: 95,
        layer: 'presentation',
        packageScope: null,
        metrics: {
          fanIn: 0,
          fanOut: 2,
          productionDependents: 0,
          testDependents: 5,
          cyclomaticComplexity: 6,
          maxFunctionCC: 6,
          avgFunctionCC: 3.5,
          highComplexityFunctionsCount: 0,
          functionCount: 6,
          totalFileCC: 18,
          ccMeasurementMode: 'heuristic-function',
          cycleLength: 1,
        },
      },
    ],
    edges: [],
  };
}

describe('MetricsPanel architecture styling and per-function CC labels', () => {
  it('renders unclassified architecture with neutral slate style (never red) and shows Max CC por función', () => {
    const display = formatArchitectureDisplay('unclassified', 38);
    expect(display.colorClass).toContain('slate');
    expect(display.colorClass).not.toContain('red');

    render(<MetricsPanel graph={makeSampleGraph('unclassified', 38)} />);
    const label = screen.getByText('Mixta / Sin patrón único');
    expect(label.className).not.toContain('text-red-400');
    expect(screen.getByText('Max CC por función')).toBeTruthy();
    expect(screen.getByText('CLI / Entrypoint')).toBeTruthy();
  });

  it('formats hybrid architecture patterns cleanly with informative cyan styling', () => {
    const display = formatArchitectureDisplay('hybrid:layered+hexagonal', 62);
    expect(display.label).toBe('Híbrida · En Capas + Hexagonal');
    expect(display.colorClass).toContain('cyan');
  });
});

