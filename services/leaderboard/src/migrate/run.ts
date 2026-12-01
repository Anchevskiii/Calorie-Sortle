import { join } from 'node:path';
import { loadLocalEnv } from '../local-env';
import { applyMigrations, readMigrations } from './migrate';

async function run(): Promise<void> {
  loadLocalEnv();
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is not set');

  const migrations = readMigrations(join(__dirname, '../../prisma/migrations'));
  const applied = await applyMigrations(databaseUrl, migrations);
  console.log(applied.length ? `Applied migrations: ${applied.join(', ')}` : 'Database is up to date');
}

void run().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
