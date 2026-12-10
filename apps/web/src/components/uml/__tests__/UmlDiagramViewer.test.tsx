import React from 'react';
import type { ProjectGraph } from '@analysoft/types';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UmlDiagramViewer } from '../UmlDiagramViewer';

afterEach(cleanup);

const sampleGraph: ProjectGraph = {
  schemaVersion: '1.0.0',
  meta: {
    projectName: 'OrdersApp',
    generatedAt: '2026-12-06T00:00:00.000Z',
    detectedFrameworks: ['nestjs'],
    detectedArchitecture: 'layered',
    architectureConfidence: 92,
    overallHealthScore: 91,
    parseErrors: [],
  },
  nodes: [
    {
      id: 'src/orders/order.controller.ts',
      language: 'ts',
      frameworkRole: 'controller',
      loc: 60,
      exports: ['OrderController'],
      healthScore: 95,
      layer: 'presentation',
      packageScope: 'orders',
      metrics: { fanIn: 0, fanOut: 1, cyclomaticComplexity: 2, cycleLength: 1 },
    },
    {
      id: 'src/orders/order.service.ts',
      language: 'ts',
      frameworkRole: 'service',
      loc: 110,
      exports: ['OrderService'],
      healthScore: 88,
      layer: 'application',
      packageScope: 'orders',
      metrics: { fanIn: 1, fanOut: 0, cyclomaticComplexity: 5, cycleLength: 1 },
    },
  ],
  edges: [
    {
      source: 'src/orders/order.controller.ts',
      target: 'src/orders/order.service.ts',
      type: 'import',
      isCircular: false,
      importedSymbols: ['OrderService'],
    },
  ],
};

describe('UmlDiagramViewer', () => {
  it('switches between component, class, and sequence UML diagrams and exports .puml / .svg', () => {
    const onSelectNode = vi.fn();
    URL.createObjectURL = vi.fn(() => 'blob:mock-uml');
    URL.revokeObjectURL = vi.fn();

    render(
      <UmlDiagramViewer
        graph={sampleGraph}
        selectedNodeId={null}
        onSelectNode={onSelectNode}
      />,
    );

    // PlantUML code shown by default in split view
    expect(screen.getByText(/@startuml/)).toBeTruthy();

    // Switch to Class UML
    fireEvent.click(screen.getByRole('button', { name: /Clases/i }));
    expect(screen.getAllByText(/OrderService/).length).toBeGreaterThanOrEqual(2);

    // Switch code tab to Mermaid
    fireEvent.click(screen.getByRole('button', { name: /Mermaid/i }));
    expect(screen.getByText(/classDiagram/)).toBeTruthy();

    // Switch to Sequence UML
    fireEvent.click(screen.getByRole('button', { name: /Secuencia/i }));
    expect(screen.getByText(/sequenceDiagram/)).toBeTruthy();

    // Export .puml and .svg
    fireEvent.click(screen.getByRole('button', { name: /⬇️ \.puml/i }));
    fireEvent.click(screen.getByRole('button', { name: /🖼️ SVG/i }));
    expect(URL.createObjectURL).toHaveBeenCalledTimes(2);
  });
});
