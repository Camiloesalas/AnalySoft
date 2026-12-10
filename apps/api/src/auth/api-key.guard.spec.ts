import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ApiKeyGuard } from './api-key.guard';

function createMockContext(headers: Record<string, string | string[] | undefined>): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ headers }),
    }),
  } as unknown as ExecutionContext;
}

describe('ApiKeyGuard', () => {
  const originalKey = process.env.ANALYSOFT_API_KEY;
  const originalEnv = process.env.NODE_ENV;
  const originalAllowLocal = process.env.ALLOW_UNAUTHENTICATED_LOCAL;

  afterEach(() => {
    if (originalKey === undefined) delete process.env.ANALYSOFT_API_KEY;
    else process.env.ANALYSOFT_API_KEY = originalKey;

    if (originalEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalEnv;

    if (originalAllowLocal === undefined) delete process.env.ALLOW_UNAUTHENTICATED_LOCAL;
    else process.env.ALLOW_UNAUTHENTICATED_LOCAL = originalAllowLocal;
  });

  it('allows local development access when ANALYSOFT_API_KEY is unset outside production', () => {
    delete process.env.ANALYSOFT_API_KEY;
    process.env.NODE_ENV = 'development';
    const guard = new ApiKeyGuard();

    expect(guard.canActivate(createMockContext({}))).toBe(true);
  });

  it('fails closed in production when ANALYSOFT_API_KEY is unset', () => {
    delete process.env.ANALYSOFT_API_KEY;
    process.env.NODE_ENV = 'production';
    delete process.env.ALLOW_UNAUTHENTICATED_LOCAL;
    const guard = new ApiKeyGuard();

    expect(() => guard.canActivate(createMockContext({}))).toThrow(UnauthorizedException);
  });

  it('allows valid X-API-KEY and rejects missing, invalid, or array headers', () => {
    process.env.ANALYSOFT_API_KEY = 'super-secret-local-key';
    const guard = new ApiKeyGuard();

    expect(guard.canActivate(createMockContext({ 'x-api-key': 'super-secret-local-key' }))).toBe(true);
    expect(() => guard.canActivate(createMockContext({}))).toThrow(UnauthorizedException);
    expect(() => guard.canActivate(createMockContext({ 'x-api-key': 'wrong-key' }))).toThrow(UnauthorizedException);
    expect(() =>
      guard.canActivate(createMockContext({ 'x-api-key': ['super-secret-local-key'] })),
    ).toThrow(UnauthorizedException);
  });
});

