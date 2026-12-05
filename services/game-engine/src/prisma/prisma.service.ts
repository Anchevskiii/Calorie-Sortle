import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { AppConfig } from '../config.js';
import { PrismaClient } from '../generated/prisma/client.js';

/**
 * Prisma client as a Nest provider, with a small, limited connection pool
 * (the assignment asks for careful use of database connections).
 * Prisma connects on the first query and disconnects when the app shuts down.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(config: AppConfig) {
    super({ adapter: new PrismaPg({ connectionString: config.databaseUrl, max: config.dbPoolMax }) });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
