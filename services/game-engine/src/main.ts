import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { AppLogger } from './common/logging.js';
import { setupApp } from './setup-app.js';

try {
  process.loadEnvFile();
} catch {
  // no .env file (e.g. in Docker, where Compose sets the variables)
}

const app = await NestFactory.create(AppModule);
setupApp(app);

// Close the server and database connections cleanly when Docker stops the container.
app.enableShutdownHooks();

await app.listen(Number(process.env.PORT ?? 3000), process.env.HOST ?? '0.0.0.0');
app.get(AppLogger).info('Game Engine started');
