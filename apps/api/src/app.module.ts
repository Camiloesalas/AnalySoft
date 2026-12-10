import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { AnalyzeModule } from './analyze/analyze.module';
import { BinaryModule } from './binary/binary.module';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    ThrottlerModule.forRoot([
      {
        name: 'short',
        ttl: 1000,
        limit: 3, // max 3 requests/sec
      },
      {
        name: 'medium',
        ttl: 10000,
        limit: 10, // max 10 requests/10 sec
      },
      {
        name: 'long',
        ttl: 60000,
        limit: 30, // max 30 requests/min
      },
    ]),
    PrismaModule,
    AuthModule,
    AnalyzeModule,
    BinaryModule,
    HealthModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
