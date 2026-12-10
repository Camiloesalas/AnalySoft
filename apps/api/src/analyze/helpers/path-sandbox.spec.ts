import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { BadRequestException, ForbiddenException, Logger } from '@nestjs/common';
import { validateAndSandboxPath } from './path-sandbox';

describe('validateAndSandboxPath', () => {
  const logger = new Logger('PathSandboxTest');
  const originalAllowedBase = process.env.ALLOWED_BASE_PATH;
  let tempRoot: string;

  beforeEach(() => {
    tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'analysoft-sandbox-'));
    delete process.env.ALLOWED_BASE_PATH;
  });

  afterEach(() => {
    if (originalAllowedBase === undefined) {
      delete process.env.ALLOWED_BASE_PATH;
    } else {
      process.env.ALLOWED_BASE_PATH = originalAllowedBase;
    }
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });

  it('returns the canonical real path for a valid local directory', () => {
    const result = validateAndSandboxPath(tempRoot, logger);
    expect(result).toBe(fs.realpathSync.native(tempRoot));
  });

  it('rejects empty paths and null-byte payloads', () => {
    expect(() => validateAndSandboxPath('', logger)).toThrow(BadRequestException);
    expect(() => validateAndSandboxPath(`${tempRoot}\0evil`, logger)).toThrow(BadRequestException);
  });

  it('rejects UNC network paths', () => {
    expect(() => validateAndSandboxPath('\\\\server\\share\\repo', logger)).toThrow(ForbiddenException);
  });

  it('rejects non-existent paths and file paths', () => {
    const missing = path.join(tempRoot, 'does-not-exist');
    expect(() => validateAndSandboxPath(missing, logger)).toThrow(BadRequestException);

    const filePath = path.join(tempRoot, 'file.txt');
    fs.writeFileSync(filePath, 'hello');
    expect(() => validateAndSandboxPath(filePath, logger)).toThrow(BadRequestException);
  });

  it('blocks partial-prefix sibling bypasses when ALLOWED_BASE_PATH is set', () => {
    const allowedDir = path.join(tempRoot, 'repos');
    const siblingDir = path.join(tempRoot, 'repos-secrets');
    fs.mkdirSync(allowedDir);
    fs.mkdirSync(siblingDir);
    process.env.ALLOWED_BASE_PATH = allowedDir;

    expect(validateAndSandboxPath(allowedDir, logger)).toBe(fs.realpathSync.native(allowedDir));
    expect(() => validateAndSandboxPath(siblingDir, logger)).toThrow(ForbiddenException);
  });
});

