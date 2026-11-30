import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createPrisma } from './db.js';
import { UsdaClient } from './usda/usda.client.js';

try {
  process.loadEnvFile();
} catch {
  // no .env file (e.g. in Docker, where Compose sets the variables)
}

const config = loadConfig();
const prisma = createPrisma(config.databaseUrl, config.dbPoolMax);
const app = await buildApp({
  prisma,
  usda: new UsdaClient(config.usdaApiKey),
  fastify: { logger: { level: config.logLevel } },
});
app.addHook('onClose', async () => prisma.$disconnect());

// Close the server and database connections cleanly when Docker stops the container.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    app.log.info(`Received ${signal}, shutting down`);
    await app.close();
    process.exit(0);
  });
}

try {
  await app.listen({ host: config.host, port: config.port });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
