import { applyMigrations, migrationDirectory, readMigrations } from './migrate';

try {
  process.loadEnvFile();
} catch {
  // No local .env file is required in Docker.
}

async function run(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error('DATABASE_URL is not set');
    process.exitCode = 1;
    return;
  }

  try {
    const applied = await applyMigrations(databaseUrl, readMigrations(migrationDirectory()));
    console.log(
      applied.length
        ? `Applied ${applied.length} migration(s): ${applied.join(', ')}`
        : 'Database is up to date',
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}

void run();
