import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { loadLocalEnv } from './local-env';
import { setupApp } from './setup-app';

async function bootstrap() {
  loadLocalEnv();
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  setupApp(app);
  await app.listen(Number(process.env.PORT ?? 3002));
}

void bootstrap();
