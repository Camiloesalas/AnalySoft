import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { describe, expect, it } from 'vitest';
import type { BinaryAuditReport, GraphEdge, GraphNode } from '@analysoft/types';
import { extractRecoveredManifest } from '../src/manifest-extractor';
import { buildBinaryAuditMarkdown } from '../src/report-markdown';

describe('buildBinaryAuditMarkdown & extractRecoveredManifest', () => {
  it('extracts package.json, .csproj dependencies, target framework, and IPC/HTTP endpoints', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'analysoft-manifest-'));
    try {
      await fs.writeFile(
        path.join(dir, 'package.json'),
        JSON.stringify({ main: 'main.js', dependencies: { electron: '^31.0.0', axios: '^1.7.0' } }),
      );
      await fs.writeFile(
        path.join(dir, 'App.csproj'),
        '<Project><PropertyGroup><TargetFramework>net8.0-windows</TargetFramework></PropertyGroup><ItemGroup><PackageReference Include="Newtonsoft.Json" Version="13.0.3" /></ItemGroup></Project>',
      );
      await fs.writeFile(
        path.join(dir, 'main.js'),
        'ipcMain.handle("db:query", () => fetch("https://api.example.com/v1/orders"));\n',
      );
      await fs.writeFile(
        path.join(dir, 'OrdersController.cs'),
        '[HttpGet("/api/orders")] public void Get() {}\n',
      );

      const manifest = await extractRecoveredManifest(dir);
      expect(manifest.mainEntry).toBe('main.js');
      expect(manifest.targetFramework).toBe('net8.0-windows');
      expect(manifest.dependencies.some((d) => d.name === 'electron')).toBe(true);
      expect(manifest.dependencies.some((d) => d.name === 'Newtonsoft.Json')).toBe(true);
      expect(manifest.endpoints).toContain('db:query');
      expect(manifest.endpoints).toContain('/api/orders');
      expect(manifest.endpoints).toContain('https://api.example.com/v1/orders');
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('generates a complete Markdown blueprint with entry points, hubs, Mermaid diagram, and manifest', () => {
    const report: BinaryAuditReport = {
      fileName: 'DemoApp.exe',
      fileSizeBytes: 120000,
      analyzedAt: '2026-12-06T22:00:00.000Z',
      mode: 'recover',
      technology: 'electron',
      technologyLabel: 'Electron (JavaScript / TypeScript)',
      technologySignals: ['Archivo ASAR detectado'],
      packerDetected: null,
      isSigned: false,
      is64Bit: true,
      pdbPath: null,
      sections: [
        {
          name: '.text',
          virtualSize: 2048,
          rawSize: 2048,
          entropy: 6.2,
          isExecutable: true,
          isHighEntropy: false,
        },
      ],
      averageEntropy: 6.2,
      stringsSampleCount: 40,
      findings: [
        {
          kind: 'api-key',
          label: 'API Key expuesta',
          preview: 'AKIA***MPLE',
          severity: 'critical',
        },
      ],
      readabilityScore: 95,
      clonabilityRiskScore: 98,
      riskLevel: 'critical',
      recommendations: [
        {
          id: 'rotate-secrets',
          priority: 'high',
          title: 'Rotar secretos',
          detail: 'Retirar claves del binario.',
        },
      ],
      extraction: {
        attempted: true,
        succeeded: true,
        adapter: 'electron-asar',
        toolUsed: 'built-in-asar',
        extractedFilesCount: 2,
        outputPath: 'C:\\tmp\\recovered',
        confidence: 'high',
        notes: ['OK'],
      },
    };

    const nodes: GraphNode[] = [
      {
        id: 'main.js',
        language: 'js',
        frameworkRole: 'bootstrap',
        loc: 40,
        exports: ['App'],
        healthScore: 92,
        layer: 'presentation',
        packageScope: null,
        metrics: { fanIn: 0, fanOut: 1, cyclomaticComplexity: 2, cycleLength: 1 },
      },
      {
        id: 'services/auth.js',
        language: 'js',
        frameworkRole: 'service',
        loc: 80,
        exports: ['AuthService'],
        healthScore: 88,
        layer: 'application',
        packageScope: null,
        metrics: { fanIn: 4, fanOut: 0, cyclomaticComplexity: 4, cycleLength: 1 },
      },
    ];
    const edges: GraphEdge[] = [
      {
        source: 'main.js',
        target: 'services/auth.js',
        type: 'import',
        importedSymbols: ['AuthService'],
        isCircular: false,
      },
    ];

    const md = buildBinaryAuditMarkdown(report, nodes, edges, {
      targetFramework: null,
      mainEntry: 'main.js',
      dependencies: [{ name: 'electron', version: '^31.0.0', source: 'package.json' }],
      endpoints: ['db:query'],
    });

    expect(md).toContain('# AnalySoft — Informe de Auditoría de Ejecutable');
    expect(md).toContain('## Guía de Reconstrucción');
    expect(md).toContain('`main.js`');
    expect(md).toContain('## Manifiesto de Librerías y Superficie Externa');
    expect(md).toContain('`electron`');
    expect(md).toContain('`db:query`');
    expect(md).toContain('```mermaid');
    expect(md).toContain('N1["main.js"] --> N2["services/auth.js"]');
    expect(md).toContain('## Mapa de Dependencias entre Módulos (1)');
  });

  it('handles empty sections, empty findings, and static-only audit mode cleanly', () => {
    const emptyReport: BinaryAuditReport = {
      fileName: 'clean.exe',
      fileSizeBytes: 1024,
      analyzedAt: '2026-12-06T22:00:00.000Z',
      mode: 'audit',
      technology: 'native',
      technologyLabel: 'Nativo',
      technologySignals: [],
      packerDetected: 'UPX',
      isSigned: true,
      is64Bit: false,
      pdbPath: null,
      sections: [],
      averageEntropy: 0,
      stringsSampleCount: 0,
      findings: [],
      readabilityScore: null,
      clonabilityRiskScore: 15,
      riskLevel: 'low',
      recommendations: [],
      extraction: {
        attempted: false,
        succeeded: false,
        adapter: null,
        toolUsed: null,
        extractedFilesCount: 0,
        outputPath: null,
        confidence: 'none',
        notes: [],
      },
    };

    const md = buildBinaryAuditMarkdown(emptyReport, []);
    expect(md).toContain('Auditoría estática');
    expect(md).toContain('Sin secretos en texto plano');
    expect(md).toContain('Sin secciones PE');
    expect(md).toContain('No se extrajeron archivos fuente');
  });
});
