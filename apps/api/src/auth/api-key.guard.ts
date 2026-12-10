import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import type { Request } from 'express';

function safeKeyEquals(provided: string, expected: string): boolean {
  const hashProvided = crypto.createHash('sha256').update(provided).digest();
  const hashExpected = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(hashProvided, hashExpected);
}

@Injectable()
export class ApiKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const requiredApiKey = process.env.ANALYSOFT_API_KEY;

    if (!requiredApiKey) {
      const isProd = process.env.NODE_ENV === 'production';
      const allowLocal = process.env.ALLOW_UNAUTHENTICATED_LOCAL === 'true';
      if (isProd && !allowLocal) {
        throw new UnauthorizedException('API key authentication is required in production');
      }
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const apiKey = request.headers['x-api-key'];

    if (typeof apiKey !== 'string' || !apiKey || !safeKeyEquals(apiKey, requiredApiKey)) {
      throw new UnauthorizedException('Invalid or missing X-API-KEY header');
    }

    return true;
  }
}
