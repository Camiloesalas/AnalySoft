import { spawn, spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const apiEntry = path.join(rootDir, 'apps', 'api', 'dist', 'main.js');
const coreEntry = path.join(rootDir, 'packages', 'core', 'dist', 'index.js');
const typesEntry = path.join(rootDir, 'packages', 'types', 'dist', 'index.js');
const apiPort = process.env.PORT ?? '3001';
const apiHost = process.env.HOST ?? '127.0.0.1';
const apiHealthUrl = `http://${apiHost}:${apiPort}/api/health`;
const pnpmBin = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';

function runStep(args, label) {
  console.log(`> ${label}`);
  const result = spawnSync(pnpmBin, args, {
    cwd: rootDir,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (result.error) {
    console.error(`Failed to run "${label}": ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(`Step "${label}" exited with code ${result.status ?? 1}.`);
    process.exit(result.status ?? 1);
  }
}

const needsInitialBuild =
  !fs.existsSync(apiEntry) || !fs.existsSync(coreEntry) || !fs.existsSync(typesEntry);

if (needsInitialBuild) {
  console.log('First-time setup detected: preparing Prisma client and building workspace...');
  runStep(['--filter', '@analysoft/api', 'exec', 'prisma', 'generate'], 'prisma generate');
  runStep(['--filter', '@analysoft/api...', 'build'], 'build workspace packages & API');

  if (!fs.existsSync(apiEntry)) {
    console.error('API build output still missing at apps/api/dist/main.js.');
    process.exit(1);
  }
}

const children = [];

function shutdown(code = 0) {
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM');
  }
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

async function waitForApi(timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(apiHealthUrl, { signal: AbortSignal.timeout(2000) });
      if (res.ok) return true;
    } catch {
      // retry until API binds
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

console.log(`Starting AnalySoft API on http://${apiHost}:${apiPort}/api ...`);
const apiProc = spawn(process.execPath, [apiEntry], {
  cwd: path.join(rootDir, 'apps', 'api'),
  stdio: 'inherit',
  env: { ...process.env, HOST: apiHost, PORT: apiPort },
});
children.push(apiProc);

apiProc.on('exit', (code) => {
  if (code && code !== 0) shutdown(code);
});

const ready = await waitForApi();
if (!ready) {
  console.error('AnalySoft API did not become healthy within 60s.');
  shutdown(1);
}

function getNewestMtimeMs(dir) {
  let newest = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      newest = Math.max(newest, getNewestMtimeMs(full));
    } else if (entry.isFile()) {
      newest = Math.max(newest, fs.statSync(full).mtimeMs);
    }
  }
  return newest;
}

function isWebBuildFresh() {
  const buildIdPath = path.join(rootDir, 'apps', 'web', '.next', 'BUILD_ID');
  if (!fs.existsSync(buildIdPath)) return false;
  try {
    const buildMtime = fs.statSync(buildIdPath).mtimeMs;
    const srcMtime = getNewestMtimeMs(path.join(rootDir, 'apps', 'web', 'src'));
    return buildMtime >= srcMtime;
  } catch {
    return false;
  }
}

const webMode = isWebBuildFresh() ? 'start' : 'dev';

console.log(`Starting AnalySoft Web UI (${webMode}) on http://localhost:3000 ...`);
const webProc = spawn(pnpmBin, ['--filter', '@analysoft/web', webMode], {
  cwd: rootDir,
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, NEXT_PUBLIC_API_URL: `http://${apiHost}:${apiPort}` },
});
children.push(webProc);

webProc.on('exit', (code) => shutdown(code ?? 0));
