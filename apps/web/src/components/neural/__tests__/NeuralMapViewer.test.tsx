import React from 'react';
import type { ProjectGraph } from '@analysoft/types';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NeuralMapViewer } from '../NeuralMapViewer';

const sampleGraph: ProjectGraph = {
  schemaVersion: '1.0.0',
  meta: {
    projectName: 'AnalySoft',
    generatedAt: '2026-01-01T00:00:00.000Z',
    detectedFrameworks: ['nextjs'],
    detectedArchitecture: 'layered',
    architectureConfidence: 90,
    overallHealthScore: 82,
    parseErrors: [],
  },
  nodes: [
    {
      id: 'apps/web/src/page.tsx',
      language: 'tsx',
      frameworkRole: 'page',
      loc: 120,
      exports: ['HomePage'],
      healthScore: 90,
      layer: 'presentation',
      packageScope: 'apps/web',
      metrics: { fanIn: 0, fanOut: 1, cyclomaticComplexity: 4, cycleLength: 1 },
    },
    {
      id: 'apps/api/src/service.ts',
      language: 'ts',
      frameworkRole: 'service',
      loc: 180,
      exports: ['AnalyzeService'],
      healthScore: 62,
      layer: 'application',
      packageScope: 'apps/api',
      metrics: { fanIn: 1, fanOut: 1, cyclomaticComplexity: 8, cycleLength: 1 },
    },
    {
      id: 'apps/api/src/repo.ts',
      language: 'ts',
      frameworkRole: 'repository',
      loc: 90,
      exports: ['Repo'],
      healthScore: 42,
      layer: 'infrastructure',
      packageScope: 'apps/api',
      metrics: { fanIn: 1, fanOut: 0, cyclomaticComplexity: 3, cycleLength: 1 },
    },
  ],
  edges: [
    {
      source: 'apps/web/src/page.tsx',
      target: 'apps/api/src/service.ts',
      type: 'import',
      importedSymbols: [],
      isCircular: false,
    },
    {
      source: 'apps/api/src/service.ts',
      target: 'apps/api/src/repo.ts',
      type: 'import',
      importedSymbols: ['Repo'],
      isCircular: false,
    },
  ],
};

function createMockContext(): CanvasRenderingContext2D {
  return {
    save: vi.fn(),
    restore: vi.fn(),
    setTransform: vi.fn(),
    fillRect: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    quadraticCurveTo: vi.fn(),
    stroke: vi.fn(),
    fill: vi.fn(),
    arc: vi.fn(),
    roundRect: vi.fn(),
    fillText: vi.fn(),
    setLineDash: vi.fn(),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    font: '',
    textAlign: 'left',
  } as unknown as CanvasRenderingContext2D;
}

describe('NeuralMapViewer', () => {
  let rafSpy: ReturnType<typeof vi.spyOn>;
  let cancelRafSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    const mockCtx = createMockContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mockCtx);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 1000,
      height: 600,
      top: 0,
      left: 0,
      right: 1000,
      bottom: 600,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };

    rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 42);
    cancelRafSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders HUD controls, neuron/synapse counts, and blast-radius summary when a node is selected', () => {
    const onSelectNode = vi.fn();
    render(
      <NeuralMapViewer
        graph={sampleGraph}
        selectedNodeId="apps/api/src/service.ts"
        onSelectNode={onSelectNode}
        isActive={true}
      />,
    );

    expect(screen.getByText('🧠 Mapa Neuronal')).toBeTruthy();
    expect(screen.getByText('3 neuronas · 2 sinapsis')).toBeTruthy();
    expect(screen.getByText('↑ 1 callers')).toBeTruthy();
    expect(screen.getByText('↓ 1 deps')).toBeTruthy();
    expect(rafSpy).toHaveBeenCalled();
  });

  it('pauses requestAnimationFrame when isActive is false', () => {
    const onSelectNode = vi.fn();
    render(
      <NeuralMapViewer
        graph={sampleGraph}
        selectedNodeId="apps/api/src/service.ts"
        onSelectNode={onSelectNode}
        isActive={false}
      />,
    );

    expect(rafSpy).not.toHaveBeenCalled();
  });

  it('updates controls (layout, direction, color mode, pulses, health filter) cleanly', () => {
    const onSelectNode = vi.fn();
    render(
      <NeuralMapViewer
        graph={sampleGraph}
        selectedNodeId="apps/api/src/service.ts"
        onSelectNode={onSelectNode}
        isActive={true}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Orgánico' }));
    fireEvent.click(screen.getByRole('button', { name: 'Upstream ↑' }));
    expect(screen.getByText('↓ 0 deps')).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: 'Capas' })[1]);
    expect(screen.getByText('Presentación')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Filtrar por salud'), { target: { value: 'red' } });
    expect(screen.getByText('1 neuronas · 0 sinapsis')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '⚡ Pulsos' }));
    expect(cancelRafSpy).toHaveBeenCalled();
  });

  it('supports zoom buttons, wheel zoom, and pointer drag/click on canvas', () => {
    const onSelectNode = vi.fn();
    render(
      <NeuralMapViewer
        graph={sampleGraph}
        selectedNodeId={null}
        onSelectNode={onSelectNode}
        isActive={true}
      />,
    );

    const canvas = screen.getByTestId('neural-canvas');
    fireEvent.click(screen.getByLabelText('Acercar'));
    fireEvent.click(screen.getByLabelText('Alejar'));
    fireEvent.click(screen.getByLabelText('Ajustar vista'));

    fireEvent.wheel(canvas, { deltaY: -100, clientX: 500, clientY: 300 });
    fireEvent.pointerDown(canvas, { clientX: 10, clientY: 10 });
    fireEvent.pointerMove(canvas, { clientX: 40, clientY: 30 });
    fireEvent.pointerUp(canvas, { clientX: 40, clientY: 30 });

    // Drag > 4px should NOT trigger node selection
    expect(onSelectNode).not.toHaveBeenCalled();

    // Short click on empty space triggers onSelectNode(null)
    fireEvent.pointerDown(canvas, { clientX: 5, clientY: 5 });
    fireEvent.pointerUp(canvas, { clientX: 5, clientY: 5 });
    expect(onSelectNode).toHaveBeenCalledWith(null);

    // Pointer leave clears hover cleanly
    fireEvent.pointerLeave(canvas);
  });

  it('displays journey breadcrumbs and lets users hop directly to upstream/downstream neighbors', () => {
    const onSelectNode = vi.fn();
    render(
      <NeuralMapViewer
        graph={sampleGraph}
        selectedNodeId="apps/api/src/service.ts"
        onSelectNode={onSelectNode}
        isActive={true}
      />,
    );

    expect(screen.getByTestId('neural-journey-bar')).toBeTruthy();
    expect(screen.getByText(/Quienes la usan \(1\)/)).toBeTruthy();
    expect(screen.getByText(/A quienes llama \(1\)/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /repo\.ts →/ }));
    expect(onSelectNode).toHaveBeenCalledWith(sampleGraph.nodes[2]);

    fireEvent.click(screen.getByRole('button', { name: /← page\.tsx/ }));
    expect(onSelectNode).toHaveBeenCalledWith(sampleGraph.nodes[0]);
  });
});

