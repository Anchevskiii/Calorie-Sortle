import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.js';

/**
 * Creates the Prisma client with a small, limited connection pool
 * (the assignment asks for careful use of database connections).
 */
export function createPrisma(databaseUrl: string, poolMax = 5): PrismaClient {
  const adapter = new PrismaPg({ connectionString: databaseUrl, max: poolMax });
  return new PrismaClient({ adapter });
}

export type { PrismaClient };
