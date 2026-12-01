import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL is not set');

    const max = Number(process.env.DB_POOL_MAX ?? 5);
    if (!Number.isInteger(max) || max < 1) throw new Error('Invalid DB_POOL_MAX');

    super({ adapter: new PrismaPg({ connectionString, max }) });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
