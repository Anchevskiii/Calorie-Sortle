import { buildApp, type App } from '../app.js';
import { createPrisma, type PrismaClient } from '../db.js';
import { loadSeedData } from '../seed/seed-data.js';
import { seedDatabase } from '../seed/seed.js';
import { FakeUsda } from './fake-usda.js';

try {
  process.loadEnvFile();
} catch {
  // no .env file
}

/** Integration tests run only when a separate test database is configured (DATABASE_URL_TEST). */
export const testDatabaseUrl = process.env.DATABASE_URL_TEST;

export interface TestContext {
  app: App;
  prisma: PrismaClient;
  usda: FakeUsda;
  /** Empties the test database and loads the normal seed (12 categories, 150 foods). */
  reset(): Promise<void>;
  close(): Promise<void>;
}

export async function createTestContext(): Promise<TestContext> {
  if (!testDatabaseUrl) throw new Error('DATABASE_URL_TEST is not set');
  if (testDatabaseUrl === process.env.DATABASE_URL) throw new Error('DATABASE_URL_TEST must not be the main database');

  const prisma = createPrisma(testDatabaseUrl, 2);
  const usda = new FakeUsda();
  const app = await buildApp({ prisma, usda, fastify: { logger: false } });

  return {
    app,
    prisma,
    usda,
    async reset() {
      usda.available = true;
      await prisma.$executeRaw`TRUNCATE foods, categories, seed_versions RESTART IDENTITY CASCADE`;
      await seedDatabase(prisma, loadSeedData());
    },
    async close() {
      await app.close();
      await prisma.$disconnect();
    },
  };
}
