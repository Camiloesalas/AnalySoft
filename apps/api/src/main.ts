import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);

  app.use(helmet());

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const corsOrigins = process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
    : ['http://localhost:3000'];
  app.enableCors({
    origin: corsOrigins,
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-API-KEY'],
    exposedHeaders: [
      'Content-Disposition',
      'X-Analysoft-Files-Count',
      'X-Analysoft-Quarantined-Count',
    ],
  });

  app.setGlobalPrefix('api');

  const port = process.env.PORT ?? 3001;
  const host = process.env.HOST ?? '127.0.0.1';
  await app.listen(port, host);

  logger.log(`AnalySoft API running on: http://${host}:${port}/api`);
  logger.log(`Health check: http://${host}:${port}/api/health`);
}

bootstrap();
