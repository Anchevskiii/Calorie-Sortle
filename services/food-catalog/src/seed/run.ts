/**
 * Entry point for seeding: `npm run db:seed` locally, `node dist/seed/run.js` in Docker
 * (after `prisma migrate deploy`, before the server starts). Exits with an error code
 * if seeding fails, so the container start stops too.
 */
import { createPrisma } from '../db.js';
import { loadSeedData, SEED_VERSION } from './seed-data.js';
import { seedDatabase } from './seed.js';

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

const prisma = createPrisma(databaseUrl, 1);
try {
  const result = await seedDatabase(prisma, loadSeedData());
  console.log(
    result.applied
      ? `Seed v${SEED_VERSION} applied: ${result.categories} categories, ${result.foods} foods`
      : `Seed v${SEED_VERSION} already applied, nothing to do`,
  );
} catch (err) {
  console.error('Seeding failed:', err);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
