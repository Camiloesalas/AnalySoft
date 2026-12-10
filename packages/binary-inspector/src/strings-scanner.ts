import type { BinarySecretFinding } from '@analysoft/types';
import { extractPrintableChunks } from './printable-strings';

export interface StringsScanResult {
  stringsSampleCount: number;
  findings: BinarySecretFinding[];
}

interface SecretRule {
  kind: BinarySecretFinding['kind'];
  label: string;
  severity: BinarySecretFinding['severity'];
  regex: RegExp;
}

const MAX_FINDINGS = 25;

const SECRET_RULES: SecretRule[] = [
  {
    kind: 'private-key',
    label: 'Clave privada PEM embebida',
    severity: 'critical',
    regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
  },
  {
    kind: 'api-key',
    label: 'Posible API Key / Token expuesto',
    severity: 'critical',
    regex: /\b(?:AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{36}|sk-[A-Za-z0-9]{24,}|AIza[0-9A-Za-z\-_]{35})\b/g,
  },
  {
    kind: 'connection-string',
    label: 'Cadena de conexión con credenciales',
    severity: 'high',
    regex: /(?:mongodb\+srv|postgres|postgresql|mysql|redis):\/\/[^:\s'"]+:[^@\s'"]+@[^\s'"]+/gi,
  },
  {
    kind: 'internal-url',
    label: 'Endpoint interno o de desarrollo embebido',
    severity: 'medium',
    regex: /https?:\/\/(?:localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+)(?::\d+)?(?:\/[^\s'"]*)?/gi,
  },
];

function redactPreview(raw: string): string {
  return raw.length <= 14 ? `${raw.slice(0, 4)}***` : `${raw.slice(0, 10)}***${raw.slice(-4)}`;
}

export function scanBinaryStrings(buf: Buffer, pdbPath: string | null): StringsScanResult {
  const chunks = extractPrintableChunks(buf);
  const findings: BinarySecretFinding[] = [];
  const seen = new Set<string>();

  if (pdbPath) {
    findings.push({
      kind: 'pdb-path',
      label: 'Ruta local de símbolos de depuración (.pdb) expuesta',
      preview: pdbPath,
      severity: 'medium',
    });
  }

  const corpus = chunks.join('\n');
  for (const rule of SECRET_RULES) {
    rule.regex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = rule.regex.exec(corpus)) !== null && findings.length < MAX_FINDINGS) {
      const value = match[0];
      const key = `${rule.kind}:${value}`;
      if (seen.has(key)) continue;
      seen.add(key);

      findings.push({
        kind: rule.kind,
        label: rule.label,
        preview: rule.kind === 'internal-url' ? value : redactPreview(value),
        severity: rule.severity,
      });
    }
  }

  return { stringsSampleCount: chunks.length, findings };
}
