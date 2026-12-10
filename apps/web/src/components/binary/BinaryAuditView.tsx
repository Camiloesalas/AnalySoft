'use client';

import React, { useState } from 'react';
import type { BinaryAuditMode, BinaryAuditReport, BinaryRiskLevel, GraphNode } from '@analysoft/types';
import { BinaryZipExportModal } from './BinaryZipExportModal';
import { downloadTextFile } from './download-report';

interface BinaryAuditViewProps {
  report: BinaryAuditReport;
  nodes: GraphNode[];
  binaryPath?: string | null;
  binaryMode?: BinaryAuditMode;
  onOpenNeuralMap: () => void;
}

const RISK_STYLE: Record<BinaryRiskLevel, { badge: string; label: string; bar: string }> = {
  critical: { badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40', label: 'Riesgo Crítico', bar: '#f43f5e' },
  high: { badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40', label: 'Riesgo Alto', bar: '#f59e0b' },
  medium: { badge: 'bg-yellow-500/20 text-yellow-200 border-yellow-500/40', label: 'Riesgo Medio', bar: '#eab308' },
  low: { badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40', label: 'Riesgo Bajo', bar: '#10b981' },
};

const PRIORITY_BADGE: Record<string, string> = {
  high: 'bg-rose-500/20 text-rose-300',
  medium: 'bg-amber-500/20 text-amber-300',
  low: 'bg-sky-500/20 text-sky-300',
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function BinaryAuditView({
  report,
  nodes,
  binaryPath,
  binaryMode,
  onOpenNeuralMap,
}: BinaryAuditViewProps) {
  const [showZipModal, setShowZipModal] = useState(false);
  const style = RISK_STYLE[report.riskLevel];
  const baseName = report.fileName.replace(/\.[^.]+$/, '') || 'binary';

  const handleDownloadMarkdown = () => {
    const content =
      report.reportMarkdown ??
      `# Informe de Auditoría: ${report.fileName}\n\nRiesgo de clonación: ${report.clonabilityRiskScore}/100 (${report.riskLevel})\n`;
    downloadTextFile(`${baseName}-analysoft-report.md`, content, 'text/markdown;charset=utf-8');
  };

  const handleDownloadJson = () => {
    const payload = JSON.stringify({ binaryAudit: report, extractedNodes: nodes }, null, 2);
    downloadTextFile(`${baseName}-analysoft-report.json`, payload, 'application/json;charset=utf-8');
  };

  return (
    <div className="h-full overflow-y-auto bg-[#030712] p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="glass rounded-2xl border border-indigo-500/20 p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl font-extrabold text-white">🛡️ {report.fileName}</h2>
              <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${style.badge}`}>
                {style.label}
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-1">
              {report.technologyLabel} · {formatBytes(report.fileSizeBytes)} ·{' '}
              {report.is64Bit ? '64-bit' : '32-bit / Archivo'} ·{' '}
              {report.isSigned ? 'Firmado (Authenticode)' : 'Sin firma digital'}
            </p>
            {report.technologySignals.length > 0 && (
              <p className="text-[11px] text-indigo-300 mt-1.5">
                Señales: {report.technologySignals.join(' · ')}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="text-right mr-1">
              <div className="text-[11px] uppercase tracking-wider text-gray-400">
                Riesgo de Clonación
              </div>
              <div className="text-3xl font-black" style={{ color: style.bar }}>
                {report.clonabilityRiskScore}
                <span className="text-sm text-gray-500 font-medium"> / 100</span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-indigo-500/30 text-xs font-semibold text-indigo-200 transition-colors"
            >
              📄 Descargar Informe (.md)
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-gray-200 transition-colors"
            >
              📦 JSON
            </button>
            {binaryPath && (
              <button
                type="button"
                onClick={() => setShowZipModal(true)}
                className="px-3.5 py-2.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-xs font-semibold text-emerald-200 transition-colors"
              >
                📥 Descargar raíz del proyecto (.zip)
              </button>
            )}
            {nodes.length > 0 && (
              <button
                type="button"
                onClick={onOpenNeuralMap}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition-colors"
              >
                🧠 Ver Mapa Neuronal ({nodes.length} nodos)
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div className="glass rounded-xl p-4 border border-indigo-500/15">
            <div className="text-gray-400">Empaquetador / Protector</div>
            <div className="text-sm font-bold text-white mt-1">{report.packerDetected ?? 'Ninguno'}</div>
          </div>
          <div className="glass rounded-xl p-4 border border-indigo-500/15">
            <div className="text-gray-400">Entropía Promedio</div>
            <div className="text-sm font-bold text-white mt-1">{report.averageEntropy.toFixed(2)} / 8.00</div>
          </div>
          <div className="glass rounded-xl p-4 border border-indigo-500/15">
            <div className="text-gray-400">Legibilidad Recuperada</div>
            <div className="text-sm font-bold text-white mt-1">
              {report.readabilityScore !== null ? `${report.readabilityScore}%` : 'N/A'}
            </div>
          </div>
          <div className="glass rounded-xl p-4 border border-indigo-500/15">
            <div className="text-gray-400">Archivos Extraídos</div>
            <div className="text-sm font-bold text-white mt-1">
              {report.extraction.extractedFilesCount} ({report.extraction.confidence})
            </div>
          </div>
        </div>

        <div className="glass rounded-xl p-4 border border-indigo-500/15 text-xs space-y-1.5">
          <div className="font-semibold text-indigo-300">
            Estado de Extracción ({report.extraction.adapter ?? 'solo análisis estático'})
          </div>
          <div className="text-emerald-300/90">
            🔒 Análisis en sandbox temporal: no se guardó ninguna carpeta automáticamente en tu disco.
            {binaryPath ? ' Usa «Descargar raíz del proyecto (.zip)» solo si decides conservarla.' : ''}
          </div>
          {report.extraction.notes.map((note, idx) => (
            <div key={idx} className="text-gray-300">
              • {note}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="glass rounded-xl p-5 border border-indigo-500/15 space-y-3">
            <h3 className="text-sm font-bold text-white">
              Hallazgos Estáticos ({report.findings.length})
            </h3>
            {report.findings.length === 0 ? (
              <p className="text-xs text-emerald-400">
                No se detectaron secretos en texto plano ni rutas .pdb expuestas.
              </p>
            ) : (
              <div className="space-y-2">
                {report.findings.map((f, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg bg-slate-900/70 border border-slate-800 p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-gray-200">{f.label}</span>
                      <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300">
                        {f.severity}
                      </span>
                    </div>
                    <code className="block text-[11px] text-amber-300 mt-1 break-all">{f.preview}</code>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="glass rounded-xl p-5 border border-indigo-500/15 space-y-3">
            <h3 className="text-sm font-bold text-white">
              Recomendaciones de Protección ({report.recommendations.length})
            </h3>
            <div className="space-y-2.5">
              {report.recommendations.map((rec) => (
                <div key={rec.id} className="rounded-lg bg-slate-900/70 border border-slate-800 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">{rec.title}</span>
                    <span
                      className={`text-[10px] uppercase px-1.5 py-0.5 rounded ${
                        PRIORITY_BADGE[rec.priority] ?? ''
                      }`}
                    >
                      {rec.priority}
                    </span>
                  </div>
                  <p className="text-gray-400 mt-1 leading-relaxed">{rec.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {report.imports && report.imports.length > 0 && (
          <div className="glass rounded-xl p-5 border border-indigo-500/15 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">
                Imports PE — DLLs y APIs de Windows ({report.imports.length})
              </h3>
              {report.capabilities && report.capabilities.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {report.capabilities.map((cap) => (
                    <span
                      key={cap}
                      className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30"
                    >
                      {cap}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
              {report.imports.map((imp) => (
                <div
                  key={imp.dll}
                  className="rounded-lg bg-slate-900/70 border border-slate-800 p-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-indigo-300">{imp.dll}</span>
                    <span className="text-[10px] uppercase text-gray-400">{imp.category}</span>
                  </div>
                  <div className="text-[11px] text-gray-400 mt-1 truncate">
                    {imp.functions.slice(0, 6).join(', ') || 'Sin símbolos nombrados'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {report.sections.length > 0 && (
          <div className="glass rounded-xl p-5 border border-indigo-500/15 space-y-3">
            <h3 className="text-sm font-bold text-white">Secciones PE & Entropía</h3>
            <div className="space-y-2 text-xs">
              {report.sections.map((sec) => (
                <div key={sec.name} className="flex items-center gap-3">
                  <span className="w-24 font-mono text-indigo-300 truncate">{sec.name}</span>
                  <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, (sec.entropy / 8) * 100)}%`,
                        background: sec.isHighEntropy ? '#f43f5e' : '#06b6d4',
                      }}
                    />
                  </div>
                  <span className="w-12 text-right font-mono text-gray-300">
                    {sec.entropy.toFixed(2)}
                  </span>
                  <span className="w-20 text-right text-gray-500">{formatBytes(sec.rawSize)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      {showZipModal && binaryPath && (
        <BinaryZipExportModal
          key={binaryPath}
          report={report}
          binaryPath={binaryPath}
          mode={binaryMode ?? report.mode}
          onClose={() => setShowZipModal(false)}
        />
      )}
    </div>
  );
}

