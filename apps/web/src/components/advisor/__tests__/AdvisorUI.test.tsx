import React from 'react';
import type { GraphNode, ProjectGraph } from '@analysoft/types';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NodeAdvisorSection } from '../NodeAdvisorSection';
import { ProjectAdvisorCard } from '../ProjectAdvisorCard';

afterEach(cleanup);

const riskyNode: GraphNode = {
  id: 'src/domain/order-service.ts',
  language: 'ts',
  frameworkRole: 'service',
  loc: 380,
  exports: ['createOrder'],
  healthScore: 42,
  layer: 'domain',
  packageScope: null,
  metrics: { fanIn: 12, fanOut: 1, cyclomaticComplexity: 20, cycleLength: 2 },
};

const consumerNode: GraphNode = {
  id: 'src/presentation/order.controller.ts',
  language: 'ts',
  frameworkRole: 'controller',
  loc: 70,
  exports: ['OrderController'],
  healthScore: 82,
  layer: 'presentation',
  packageScope: null,
  metrics: { fanIn: 0, fanOut: 1, cyclomaticComplexity: 3, cycleLength: 2 },
};

const sampleGraph: ProjectGraph = {
  schemaVersion: '1.0.0',
  meta: {
    projectName: 'ShopAPI',
    generatedAt: '2026-12-06T00:00:00.000Z',
    detectedFrameworks: ['nestjs'],
    detectedArchitecture: 'layered',
    architectureConfidence: 88,
    overallHealthScore: 48,
    parseErrors: [],
  },
  nodes: [riskyNode, consumerNode],
  edges: [
    { source: consumerNode.id, target: riskyNode.id, type: 'import', isCircular: true, importedSymbols: ['createOrder'] },
    { source: riskyNode.id, target: consumerNode.id, type: 'import', isCircular: true, importedSymbols: ['OrderController'] },
  ],
};

describe('Advisor UI', () => {
  it('renders project verdict, recommendations, and jumps to target files when clicked', () => {
    const onSelectNode = vi.fn();
    render(<ProjectAdvisorCard graph={sampleGraph} onSelectNode={onSelectNode} />);

    expect(screen.getByText('Diagnóstico del Proyecto')).toBeTruthy();
    expect(screen.getByText('Crítico')).toBeTruthy();
    expect(screen.getByText(/Cómo mejorar tu salud/i)).toBeTruthy();
    expect(screen.getByText(/Romper 2 archivo\(s\) en dependencias circulares/i)).toBeTruthy();

    fireEvent.click(screen.getAllByText('order-service.ts')[0]);
    expect(onSelectNode).toHaveBeenCalledWith(riskyNode);
  });

  it('explains why a file is critical and how it affects connected files', () => {
    const onSelectNode = vi.fn();
    render(
      <NodeAdvisorSection node={riskyNode} graph={sampleGraph} onSelectNode={onSelectNode} />,
    );

    expect(screen.getByText('¿Por qué es Crítico?')).toBeTruthy();
    expect(screen.getByText(/Cómo mejorar este archivo/i)).toBeTruthy();
    expect(screen.getByText(/A quién afecta si lo cambias/i)).toBeTruthy();
    expect(screen.getByText(/Ciclo bidireccional con order\.controller\.ts/i)).toBeTruthy();

    fireEvent.click(screen.getAllByText('order.controller.ts')[0]);
    expect(onSelectNode).toHaveBeenCalledWith(consumerNode);
  });
});
