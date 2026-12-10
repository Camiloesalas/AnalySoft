import type { NativeCapabilityCategory } from '@analysoft/types';

export const CAPABILITY_LABELS: Record<NativeCapabilityCategory, string> = {
  ui: 'Interfaz Gráfica (Win32 / UI)',
  network: 'Red / HTTP / Sockets',
  filesystem: 'Sistema de Archivos',
  registry: 'Registro de Windows',
  crypto: 'Criptografía / Seguridad',
  process: 'Procesos / Memoria / Shell',
  system: 'Sistema / Runtime OS',
};

const DLL_CATEGORY_MAP: ReadonlyArray<[string, NativeCapabilityCategory]> = [
  ['ws2_32', 'network'],
  ['wsock32', 'network'],
  ['wininet', 'network'],
  ['winhttp', 'network'],
  ['urlmon', 'network'],
  ['dnsapi', 'network'],
  ['iphlpapi', 'network'],
  ['crypt32', 'crypto'],
  ['bcrypt', 'crypto'],
  ['ncrypt', 'crypto'],
  ['user32', 'ui'],
  ['gdi32', 'ui'],
  ['gdiplus', 'ui'],
  ['comctl32', 'ui'],
  ['comdlg32', 'ui'],
  ['uxtheme', 'ui'],
  ['dwmapi', 'ui'],
  ['shell32', 'process'],
  ['psapi', 'process'],
  ['advapi32', 'registry'],
];

const FUNC_HINT_RULES: ReadonlyArray<[RegExp, NativeCapabilityCategory]> = [
  [/^(?:Reg[A-Z]|OpenService|CreateService)/, 'registry'],
  [/^(?:Crypt|BCrypt|Cert)/, 'crypto'],
  [/^(?:WSA|Internet|Http|WinHttp|socket|connect|send|recv)/i, 'network'],
  [/^(?:CreateProcess|ShellExecute|VirtualAlloc|OpenProcess|LoadLibrary)/, 'process'],
  [/^(?:CreateFile|ReadFile|WriteFile|DeleteFile|FindFirstFile)/, 'filesystem'],
];

export function classifyDllCapability(
  dllName: string,
  functions: string[],
): NativeCapabilityCategory {
  const lower = dllName.toLowerCase();
  const dllMatch = DLL_CATEGORY_MAP.find(([prefix]) => lower.startsWith(prefix));
  if (dllMatch) return dllMatch[1];

  for (const [regex, cat] of FUNC_HINT_RULES) {
    if (functions.some((fn) => regex.test(fn))) return cat;
  }

  return 'system';
}

export function summarizeCapabilities(categories: NativeCapabilityCategory[]): string[] {
  return [...new Set(categories)].map((cat) => CAPABILITY_LABELS[cat]);
}

