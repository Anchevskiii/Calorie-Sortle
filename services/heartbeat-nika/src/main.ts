import pg from 'pg';
import { buildApp } from './app.js';

try {
  process.loadEnvFile(); // local development; in the cloud, the provider sets the variables
} catch {
  // no .env file
}

const { DATABASE_URL, PORT = '3000' } = process.env;
if (!DATABASE_URL) throw new Error('DATABASE_URL is not set');

const db = new pg.Pool({ connectionString: DATABASE_URL, max: 5 });
const app = await buildApp(db, { logger: true });

// A cloud database may close idle connections. Without this handler, that would stop the whole process.
db.on('error', (err) => app.log.warn(`Idle database connection was closed: ${err.message}`));

// The container is stopped with SIGTERM: close the server and the database connections first.
process.once('SIGTERM', async () => {
  await app.close();
  await db.end();
  process.exit(0);
});

await app.listen({ host: '0.0.0.0', port: Number(PORT) });
