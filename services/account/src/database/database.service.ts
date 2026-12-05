import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Pool, type QueryResult, type QueryResultRow } from 'pg';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly pool: Pool;

  constructor() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL is not set');
    }

    const max = Number(process.env.DB_POOL_MAX ?? 5);
    if (!Number.isInteger(max) || max < 1) {
      throw new Error(`Invalid DB_POOL_MAX: ${process.env.DB_POOL_MAX}`);
    }

    this.pool = new Pool({ connectionString, max });
  }

  query<T extends QueryResultRow>(text: string, values: unknown[] = []): Promise<QueryResult<T>> {
    return this.pool.query<T>(text, values);
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
