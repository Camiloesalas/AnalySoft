import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import type { GraphNode, ProjectFileEntry } from '@analysoft/types';
import { FileTree } from '../FileTree';

afterEach(() => cleanup());

const sampleNode: GraphNode = {
  id: 'src/main.ts',
  language: 'ts',
  frameworkRole: 'bootstrap',
  loc: 42,
  exports: ['bootstrap'],
  metrics: { fanIn: 0, fanOut: 2, cyclomaticComplexity: 2, cycleLength: 1 },
  healthScore: 97,
  layer: 'application',
  packageScope: null,
};

const sampleProjectFiles: ProjectFileEntry[] = [
  { path: '.github/workflows/ci.yml', kind: 'config' },
  { path: 'docs/architecture.md', kind: 'doc' },
  { path: 'public/favicon.ico', kind: 'asset' },
  { path: 'src/main.ts', kind: 'code' },
  { path: 'supabase/migrations/001.sql', kind: 'data' },
  { path: 'test/app.e2e-spec.ts', kind: 'test' },
  { path: 'Dockerfile', kind: 'config' },
  { path: 'package.json', kind: 'config' },
  { path: 'README.md', kind: 'doc' },
];

describe('FileTree', () => {
  it('renders full IDE project structure by default and switches to analyzed code mode', () => {
    const onSelect = vi.fn();
    render(
      <FileTree
        nodes={[sampleNode]}
        projectFiles={sampleProjectFiles}
        selectedNodeId={null}
        onSelectNode={onSelect}
      />,
    );

    expect(screen.getByText('docs')).toBeTruthy();
    expect(screen.getByText('supabase')).toBeTruthy();
    expect(screen.getByText('test')).toBeTruthy();
    expect(screen.getByText('Dockerfile')).toBeTruthy();
    expect(screen.getByText('package.json')).toBeTruthy();

    fireEvent.click(screen.getByText('main.ts'));
    expect(onSelect).toHaveBeenCalledWith(sampleNode);

    fireEvent.click(screen.getByRole('button', { name: /Código \(1\)/i }));
    expect(screen.queryByText('Dockerfile')).toBeNull();
    expect(screen.queryByText('supabase')).toBeNull();
    expect(screen.getByText('main.ts')).toBeTruthy();
  });

  it('filters files by search query across nested folders', () => {
    render(
      <FileTree
        nodes={[sampleNode]}
        projectFiles={sampleProjectFiles}
        selectedNodeId={null}
        onSelectNode={() => undefined}
      />,
    );

    const input = screen.getByLabelText('Filtrar estructura del proyecto');
    fireEvent.change(input, { target: { value: '001.sql' } });

    expect(screen.getByText('001.sql')).toBeTruthy();
    expect(screen.queryByText('Dockerfile')).toBeNull();
  });
});

