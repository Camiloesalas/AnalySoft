import React from 'react';
import type { BinaryAuditReport } from '@analysoft/types';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BinaryAuditView } from '../BinaryAuditView';
import { BinaryOwnershipModal } from '../BinaryOwnershipModal';
import { isBinaryFilePath } from '../binary-path-utils';

afterEach(cleanup);

const sampleReport: BinaryAuditReport = {
  fileName: 'MyApp.exe',
  fileSizeBytes: 2_450_000,
  analyzedAt: '2026-12-06T00:00:00.000Z',
  mode: 'audit',
  technology: 'dotnet',
  technologyLabel: '.NET (C# / IL administrado)',
  technologySignals: ['Cabecera PE CLR (Data Directory #14) presente'],
  packerDetected: null,
  isSigned: false,
  is64Bit: true,
  pdbPath: 'C:\\dev\\MyApp.pdb',
  sections: [
    {
      name: '.text',
      virtualSize: 4096,
      rawSize: 4096,
      entropy: 6.12,
      isExecutable: true,
      isHighEntropy: false,
    },
  ],
  averageEntropy: 6.12,
  stringsSampleCount: 140,
  findings: [
    {
      kind: 'pdb-path',
      label: 'Ruta .pdb expuesta',
      preview: 'C:\\dev\\MyApp.pdb',
      severity: 'medium',
    },
  ],
  readabilityScore: 88,
  clonabilityRiskScore: 84,
  riskLevel: 'critical',
  recommendations: [
    {
      id: 'dotnet-aot-obfuscate',
      priority: 'high',
      title: 'Compilar con Native AOT o aplicar ofuscación de IL',
      detail: 'Usa PublishAot=true o un ofuscador de símbolos.',
    },
  ],
  extraction: {
    attempted: true,
    succeeded: true,
    adapter: 'dotnet-ilspycmd',
    toolUsed: 'ilspycmd',
    extractedFilesCount: 12,
    outputPath: null,
    confidence: 'high',
    notes: ['Código C# recuperado.'],
  },
};

describe('Binary Audit UI', () => {
  it('detects binary file extensions accurately', () => {
    expect(isBinaryFilePath('C:\\apps\\demo.exe')).toBe(true);
    expect(isBinaryFilePath('/tmp/app.asar')).toBe(true);
    expect(isBinaryFilePath('C:\\apps\\lib.dll')).toBe(true);
    expect(isBinaryFilePath('C:\\apps\\my-project')).toBe(false);
  });

  it('requires ownership confirmation checkbox in BinaryOwnershipModal', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <BinaryOwnershipModal
        binaryPath="C:\apps\MyApp.exe"
        onCancel={onCancel}
        onConfirm={onConfirm}
      />,
    );

    const submitBtn = screen.getByRole('button', { name: 'Iniciar Auditoría' });
    expect((submitBtn as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /Recuperar proyecto/i }));
    fireEvent.click(screen.getByRole('checkbox'));
    expect((submitBtn as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(submitBtn);
    expect(onConfirm).toHaveBeenCalledWith('recover');
  });

  it('renders BinaryAuditView metrics, findings, recommendations, download buttons, and neural map shortcut', () => {
    const onOpenNeuralMap = vi.fn();
    URL.createObjectURL = vi.fn(() => 'blob:mock');
    URL.revokeObjectURL = vi.fn();

    render(
      <BinaryAuditView
        report={{ ...sampleReport, reportMarkdown: '# Informe Test', reportPath: null }}
        binaryPath="C:\\apps\\MyApp.exe"
        binaryMode="recover"
        nodes={[
          {
            id: 'Program.cs',
            language: 'cs',
            frameworkRole: 'bootstrap',
            loc: 42,
            exports: [],
            healthScore: 95,
            layer: 'application',
            packageScope: null,
            metrics: { fanIn: 0, fanOut: 1, cyclomaticComplexity: 2, cycleLength: 1 },
          },
        ]}
        onOpenNeuralMap={onOpenNeuralMap}
      />,
    );

    expect(screen.getByText('🛡️ MyApp.exe')).toBeTruthy();
    expect(screen.getByText('Riesgo Crítico')).toBeTruthy();
    expect(screen.getByText('Ruta .pdb expuesta')).toBeTruthy();
    expect(screen.getByText('Compilar con Native AOT o aplicar ofuscación de IL')).toBeTruthy();
    expect(screen.getByText(/no se guardó ninguna carpeta automáticamente/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Descargar Informe/i }));
    fireEvent.click(screen.getByRole('button', { name: /JSON/i }));
    expect(URL.createObjectURL).toHaveBeenCalledTimes(2);

    // Explicit opt-in security confirmation before downloading project root ZIP
    fireEvent.click(screen.getByRole('button', { name: /Descargar raíz del proyecto/i }));
    const confirmZipBtn = screen.getByRole('button', { name: /Confirmar y descargar \.zip/i });
    expect((confirmZipBtn as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('checkbox'));
    expect((confirmZipBtn as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));

    fireEvent.click(screen.getByRole('button', { name: /Ver Mapa Neuronal/i }));
    expect(onOpenNeuralMap).toHaveBeenCalledTimes(1);
  });
});

