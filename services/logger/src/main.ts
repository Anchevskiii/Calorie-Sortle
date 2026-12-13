import pg from 'pg';
import { buildApp } from './app.js';

try {
  process.loadEnvFile(); // local development; in Docker, Compose sets the variables
} catch {
  // no .env file
}

const { DATABASE_URL, RABBITMQ_HOST = 'localhost', RABBITMQ_PORT = '5672', RABBITMQ_USER, RABBITMQ_PASSWORD } = process.env;
if (!DATABASE_URL) throw new Error('DATABASE_URL is not set');
if (!RABBITMQ_USER || !RABBITMQ_PASSWORD) throw new Error('RABBITMQ_USER and RABBITMQ_PASSWORD must be set');

// The same connection settings as the shared package @caloriesort/logging, which the other services use to publish.
const rabbitUrl = `amqp://${encodeURIComponent(RABBITMQ_USER)}:${encodeURIComponent(RABBITMQ_PASSWORD)}@${RABBITMQ_HOST}:${RABBITMQ_PORT}`;

const db = new pg.Pool({ connectionString: DATABASE_URL, max: 5 });
// Its own diagnostics go to standard output only: sending them to the log queue would refill it during every transfer.
const app = await buildApp(db, rabbitUrl, { logger: true });

// Docker stops the container with SIGTERM: close the server and the database connections first.
process.once('SIGTERM', async () => {
  await app.close();
  await db.end();
  process.exit(0);
});

await app.listen({ host: '0.0.0.0', port: Number(process.env.PORT ?? 3000) });
