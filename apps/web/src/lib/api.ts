import type {
  AnalyzeBinaryRequest,
  AnalyzeRequest,
  AnalyzeResponse,
  HealthResponse,
} from '@analysoft/types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API error ${res.status}: ${text}`);
  }

  return res.json() as Promise<T>;
}

function parseSafeHeaderInt(value: string | null): number {
  const parsed = Number(value ?? '0');
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export interface BinaryZipDownloadResult {
  blob: Blob;
  fileName: string;
  filesIncluded: number;
  quarantinedCount: number;
}

function parseDownloadName(header: string | null, fallback: string): string {
  const match = header?.match(/filename="([^"]+)"/i);
  return match?.[1] ?? fallback;
}

export const apiClient = {
  health: (): Promise<HealthResponse> =>
    request<HealthResponse>('/health'),

  analyze: (body: AnalyzeRequest, signal?: AbortSignal): Promise<AnalyzeResponse> =>
    request<AnalyzeResponse>('/analyze', {
      method: 'POST',
      body: JSON.stringify(body),
      signal,
    }),

  analyzeBinary: (body: AnalyzeBinaryRequest, signal?: AbortSignal): Promise<AnalyzeResponse> =>
    request<AnalyzeResponse>('/analyze-binary', {
      method: 'POST',
      body: JSON.stringify(body),
      signal,
    }),

  exportBinaryZip: async (
    body: AnalyzeBinaryRequest,
    signal?: AbortSignal,
  ): Promise<BinaryZipDownloadResult> => {
    const res = await fetch(`${API_BASE}/api/analyze-binary/export-zip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`API error ${res.status}: ${text}`);
    }
    const blob = await res.blob();
    return {
      blob,
      fileName: parseDownloadName(res.headers.get('Content-Disposition'), 'analysoft-project.zip'),
      filesIncluded: parseSafeHeaderInt(res.headers.get('X-Analysoft-Files-Count')),
      quarantinedCount: parseSafeHeaderInt(res.headers.get('X-Analysoft-Quarantined-Count')),
    };
  },
};
