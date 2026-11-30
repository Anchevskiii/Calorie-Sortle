/**
 * Seeding: `npm run db:seed` locally, `node dist/seed/run.js` in Docker (after migrations,
 * before the server starts). Game Engine only needs the default game settings (README 2.3–2.5);
 * existing settings are never overwritten, so admin changes stay.
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { SettingsService } from '../settings/settings.service.js';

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

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl, max: 1 }) });
try {
  const { count } = await prisma.settings.createMany({ data: [{ id: 1, ...SettingsService.defaults() }], skipDuplicates: true });
  console.log(count ? 'Default game settings created' : 'Game settings already exist, nothing to do');
} catch (err) {
  console.error('Seeding failed:', err);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
