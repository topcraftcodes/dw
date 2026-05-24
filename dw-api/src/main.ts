import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Global validation: strip unknown fields, forbid extra fields, coerce types.
  // Owned by Story 02 since auth is the first feature to ship DTOs.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const corsOrigin = process.env['CORS_ORIGIN'] ?? 'http://localhost:3000';
  app.enableCors({ origin: corsOrigin });

  const port = process.env['PORT'] ?? 3000;
  await app.listen(port);
  console.log(`API listening on :${port}`);
}

void bootstrap();
