import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDatabaseUrl } from '../test/test-app.js';
import { applyMigrations, readMigrations } from './migrate.js';

const migrations = readMigrations(new URL('../../prisma/migrations/', import.meta.url));

describe('readMigrations', () => {
  it('reads migrations in order with a SHA-256 checksum like Prisma', () => {
    expect(migrations.length).toBeGreaterThanOrEqual(1);
    expect(migrations.map((m) => m.name)).toEqual([...migrations.map((m) => m.name)].sort());
    expect(migrations[0]!.checksum).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe.skipIf(!testDatabaseUrl)('applyMigrations (empty schema in the test database)', () => {
  // A separate PostgreSQL schema, so the real test tables are not touched.
  const schemaUrl = `${testDatabaseUrl}${testDatabaseUrl?.includes('?') ? '&' : '?'}options=-csearch_path%3Dmigrate_test`;
  const admin = new pg.Client({ connectionString: testDatabaseUrl });

  beforeAll(async () => {
    await admin.connect();
    await admin.query('DROP SCHEMA IF EXISTS migrate_test CASCADE; CREATE SCHEMA migrate_test');
  });
  afterAll(async () => {
    await admin.query('DROP SCHEMA IF EXISTS migrate_test CASCADE');
    await admin.end();
  });

  it('applies all migrations on an empty database and records them like Prisma', async () => {
    expect(await applyMigrations(schemaUrl, migrations)).toEqual(migrations.map((m) => m.name));

    const { rows } = await admin.query('SELECT migration_name, checksum FROM migrate_test."_prisma_migrations" ORDER BY migration_name');
    expect(rows).toEqual(migrations.map((m) => ({ migration_name: m.name, checksum: m.checksum })));
    const tables = await admin.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'migrate_test'");
    expect(tables.rows.map((r) => r.table_name)).toEqual(expect.arrayContaining(['games', 'rounds', 'daily_challenges', 'settings']));
  });

  it('does nothing the second time', async () => {
    expect(await applyMigrations(schemaUrl, migrations)).toEqual([]);
  });

  it('refuses to start when an applied migration file was changed', async () => {
    const changed = migrations.map((m, i) => (i === 0 ? { ...m, checksum: 'x'.repeat(64) } : m));
    await expect(applyMigrations(schemaUrl, changed)).rejects.toThrow('was changed after it was applied');
  });
});
