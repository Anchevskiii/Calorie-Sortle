/**
 * Entry point for migrations in Docker: `node dist/migrate/run.js` (see docker-entrypoint.sh).
 * Locally use `npm run db:migrate` (Prisma CLI) to create and apply migrations.
 */
import { applyMigrations, readMigrations } from './migrate.js';

try {
  process.loadEnvFile();
} catch {
  // no .env file (e.g. in Docker)
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('DATABASE_URL is not set');
  process.exit(1);
}

// Same relative path from src/migrate (tsx) and dist/migrate (compiled).
const migrations = readMigrations(new URL('../../prisma/migrations/', import.meta.url));

try {
  const applied = await applyMigrations(databaseUrl, migrations);
  console.log(
    applied.length
      ? `Applied ${applied.length} migration(s): ${applied.join(', ')}`
      : `Database is up to date (${migrations.length} migrations)`,
  );
} catch (err) {
  console.error((err as Error).message);
  process.exitCode = 1;
}
