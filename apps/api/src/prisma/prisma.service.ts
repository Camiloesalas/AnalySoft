import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);
  public isConnected = false;

  async onModuleInit() {
    if (!process.env.DATABASE_URL) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Connection timeout (3s)')), 3000);
      });
      await Promise.race([this.$connect(), timeout]);
      this.isConnected = true;
      this.logger.log('Optional database connected successfully');
    } catch (err) {
      this.logger.warn(
        `Optional database unavailable: ${err instanceof Error ? err.message : String(err)}. Continuing in local-only mode.`,
      );
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async onModuleDestroy() {
    if (!this.isConnected) return;
    try {
      await this.$disconnect();
    } catch (err) {
      this.logger.warn(
        `Failed to disconnect database: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}
