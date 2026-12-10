import * as fs from 'fs/promises';

export interface ExtractedDependency {
  name: string;
  version: string;
  source: 'package.json' | 'csproj';
}

export interface ExtractedManifestSummary {
  targetFramework: string | null;
  mainEntry: string | null;
  dependencies: ExtractedDependency[];
  endpoints: string[];
}

const ENDPOINT_REGEX =
  /(?:ipcMain\.(?:handle|on)\(\s*['"]([^'"]+)['"]|\[Http(?:Get|Post|Put|Delete|Patch)\(\s*"([^"]+)"\s*\)\]|https?:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?:\/[^\s'"`<>)]*)?)/g;
const CSPROJ_PKG_REGEX = /<PackageReference\s+Include="([^"]+)"(?:\s+Version="([^"]+)")?/gi;
const CSPROJ_TFM_REGEX = /<TargetFramework(?:s)?>([^<]+)<\/TargetFramework(?:s)?>/i;

export async function parsePackageJsonManifest(
  filePath: string,
  out: ExtractedManifestSummary,
): Promise<void> {
  try {
    const pkg = JSON.parse(await fs.readFile(filePath, 'utf-8')) as {
      main?: string;
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    out.mainEntry = out.mainEntry ?? pkg.main ?? null;
    for (const [name, version] of Object.entries({ ...pkg.dependencies, ...pkg.devDependencies })) {
      out.dependencies.push({ name, version, source: 'package.json' });
    }
  } catch {
    // skip invalid package.json
  }
}

export async function parseCsprojManifest(
  filePath: string,
  out: ExtractedManifestSummary,
): Promise<void> {
  const xml = await fs.readFile(filePath, 'utf-8').catch(() => '');
  const tfm = xml.match(CSPROJ_TFM_REGEX);
  if (tfm) out.targetFramework = out.targetFramework ?? tfm[1].trim();

  CSPROJ_PKG_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = CSPROJ_PKG_REGEX.exec(xml)) !== null) {
    out.dependencies.push({ name: match[1], version: match[2] ?? '*', source: 'csproj' });
  }
}

export async function scanSourceEndpoints(
  filePath: string,
  seen: Set<string>,
  out: string[],
): Promise<void> {
  if (out.length >= 25) return;
  const content = await fs.readFile(filePath, 'utf-8').catch(() => '');
  ENDPOINT_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = ENDPOINT_REGEX.exec(content)) !== null && out.length < 25) {
    const found = match[1] ?? match[2] ?? match[0];
    if (!seen.has(found)) {
      seen.add(found);
      out.push(found);
    }
  }
}
