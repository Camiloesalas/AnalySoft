import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import type { ProjectProcess } from '@analysoft/core';
import { ProcessNavBar } from '../ProcessNavBar';

afterEach(() => cleanup());

const sampleProcesses: ProjectProcess[] = [
  {
    id: 'register',
    index: 1,
    name: 'Registro',
    entryNodeIds: ['src/auth/register.controller.ts'],
    nodeIds: ['src/auth/register.controller.ts', 'src/auth/register.service.ts'],
    fileCount: 2,
    edgeCount: 1,
    healthScore: 95,
    hasCycles: false,
    layers: ['presentation', 'application'],
  },
  {
    id: 'login',
    index: 2,
    name: 'Login',
    entryNodeIds: ['src/auth/login.controller.ts'],
    nodeIds: ['src/auth/login.controller.ts', 'src/auth/login.service.ts'],
    fileCount: 2,
    edgeCount: 1,
    healthScore: 68,
    hasCycles: false,
    layers: ['presentation', 'application'],
  },
  {
    id: 'postulacion',
    index: 3,
    name: 'Postulación a Vacante',
    entryNodeIds: ['src/vacancies/postulacion.controller.ts'],
    nodeIds: ['src/vacancies/postulacion.controller.ts', 'src/vacancies/postulacion.service.ts'],
    fileCount: 2,
    edgeCount: 1,
    healthScore: 88,
    hasCycles: true,
    layers: ['presentation', 'application'],
  },
];

describe('ProcessNavBar', () => {
  it('renders numbered processes and selects/deselects a process cleanly', () => {
    const onSelect = vi.fn();
    render(
      <ProcessNavBar
        processes={sampleProcesses}
        selectedProcessId={null}
        onSelectProcess={onSelect}
        totalFilesCount={12}
      />,
    );

    expect(screen.getByTestId('process-navbar')).toBeTruthy();
    expect(screen.getByText('Todos (12)')).toBeTruthy();
    expect(screen.getByText('Registro')).toBeTruthy();
    expect(screen.getByText('Login')).toBeTruthy();
    expect(screen.getByText('Postulación a Vacante')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /2\.\s*Login/i }));
    expect(onSelect).toHaveBeenCalledWith('login');

    fireEvent.click(screen.getByRole('button', { name: /Todos \(12\)/i }));
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it('shows active health summary and reset button when a process is active', () => {
    const onSelect = vi.fn();
    render(
      <ProcessNavBar
        processes={sampleProcesses}
        selectedProcessId="login"
        onSelectProcess={onSelect}
        totalFilesCount={12}
      />,
    );

    expect(screen.getByText('Salud 68/100')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Ver todo/i }));
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it('returns null when there are no processes and shows search input when > 6 processes', () => {
    const { container } = render(
      <ProcessNavBar
        processes={[]}
        selectedProcessId={null}
        onSelectProcess={() => undefined}
        totalFilesCount={0}
      />,
    );
    expect(container.firstChild).toBeNull();

    const many = Array.from({ length: 8 }, (_, idx) => ({
      ...sampleProcesses[0],
      id: `proc-${idx + 1}`,
      index: idx + 1,
      name: idx === 7 ? 'Postulación Final' : `Proceso ${idx + 1}`,
    }));
    render(
      <ProcessNavBar
        processes={many}
        selectedProcessId={null}
        onSelectProcess={() => undefined}
        totalFilesCount={40}
      />,
    );

    const searchInput = screen.getByLabelText('Buscar proceso');
    fireEvent.change(searchInput, { target: { value: 'Postulación' } });
    expect(screen.getByText('Postulación Final')).toBeTruthy();
    expect(screen.queryByText('Proceso 1')).toBeNull();
  });
});

