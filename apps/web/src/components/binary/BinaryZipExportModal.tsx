'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { BinaryAuditMode, BinaryAuditReport } from '@analysoft/types';
import { apiClient } from '@/lib/api';
import { downloadBlob } from './download-report';

interface BinaryZipExportModalProps {
  report: BinaryAuditReport;
  binaryPath: string;
  mode: BinaryAuditMode;
  onClose: () => void;
}

export function BinaryZipExportModal({
  report,
  binaryPath,
  mode,
  onClose,
}: BinaryZipExportModalProps) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const hasCautionSignals = !report.isSigned || Boolean(report.packerDetected) || report.findings.length > 0;

  const handleConfirmDownload = async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsExporting(true);
    setError(null);
    setStatus(null);
    try {
      const result = await apiClient.exportBinaryZip(
        { binaryPath, mode, ownershipConfirmed: true },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      downloadBlob(result.fileName, result.blob);
      const qNote =
        result.quarantinedCount > 0
          ? ` · ${result.quarantinedCount} archivo(s) ejecutable(s) bloqueados en cuarentena`
          : '';
      setStatus(`Descargado ${result.fileName} (${result.filesIncluded} archivos seguros${qNote}).`);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'No se pudo generar el archivo .zip');
    } finally {
      if (!controller.signal.aborted) setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="glass max-w-lg w-full rounded-2xl border border-amber-500/35 p-6 space-y-4 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-lg shrink-0">
            ⚠️
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-white">Descargar Raíz del Proyecto (.zip)</h3>
            <p className="text-xs text-gray-400 truncate mt-0.5">{report.fileName}</p>
          </div>
        </div>

        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3.5 text-xs text-amber-100 space-y-2 leading-relaxed">
          <p className="font-semibold text-amber-200">
            Verificación de seguridad antes de guardar en tu equipo:
          </p>
          <ul className="list-disc pl-4 space-y-1 text-[11px] text-amber-100/90">
            <li>
              AnalySoft <strong>no guardó ninguna carpeta automáticamente</strong> durante el análisis.
            </li>
            <li>
              El archivo <code>.zip</code> excluye en cuarentena todos los ejecutables y scripts peligrosos
              (<code>.exe</code>, <code>.dll</code>, <code>.bat</code>, <code>.ps1</code>, <code>.vbs</code>, etc.) y los lista en{' '}
              <code>findings/quarantined-files.md</code>.
            </li>
            {hasCautionSignals && (
              <li className="text-rose-200">
                Este binario presenta señales de precaución ({!report.isSigned ? 'sin firma digital' : ''}
                {!report.isSigned && report.packerDetected ? ', ' : ''}
                {report.packerDetected ? `empaquetado con ${report.packerDetected}` : ''}
                {report.findings.length > 0 ? `, ${report.findings.length} hallazgo(s)` : ''}). Ábrelo solo en un entorno aislado si desconoces su procedencia.
              </li>
            )}
          </ul>
        </div>

        <label className="flex items-start gap-2.5 text-xs text-gray-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(e) => setAcknowledged(e.target.checked)}
            className="mt-0.5 accent-emerald-500"
          />
          <span>
            Confío en el origen de este archivo o lo revisaré en un entorno aislado y deseo descargar la raíz del proyecto en formato <code>.zip</code>.
          </span>
        </label>

        {status && (
          <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-3 py-2 text-xs text-emerald-200">
            ✅ {status}
          </div>
        )}
        {error && (
          <div className="rounded-lg bg-rose-500/15 border border-rose-500/30 px-3 py-2 text-xs text-rose-200">
            ❌ {error}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs text-gray-400 hover:text-white border border-gray-800"
          >
            Cerrar
          </button>
          <button
            type="button"
            disabled={!acknowledged || isExporting}
            onClick={handleConfirmDownload}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {isExporting ? 'Empaquetando .zip...' : '📥 Confirmar y descargar .zip'}
          </button>
        </div>
      </div>
    </div>
  );
}

