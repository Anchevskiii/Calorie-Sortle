import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from './app.js';

try {
  process.loadEnvFile();
} catch {
  // no .env file
}

// These tests need a real PostgreSQL just for testing (they empty it). Without DATABASE_URL_TEST they are skipped.
const databaseUrl = process.env.DATABASE_URL_TEST;

describe.skipIf(!databaseUrl)('Heartbeat service', () => {
  let db: pg.Pool;
  let app: Awaited<ReturnType<typeof buildApp>>;

  const send = (body: object) => app.inject({ method: 'POST', url: '/heartbeats', payload: body });
  const get = (url: string) => app.inject({ method: 'GET', url });
  const heartbeat = (imeStoritve: string, status = 'UP', odzivniCasMs = 42) => ({ imeStoritve, status, odzivniCasMs });

  beforeAll(async () => {
    db = new pg.Pool({ connectionString: databaseUrl });
    app = await buildApp(db);
  });

  beforeEach(async () => {
    await db.query('DELETE FROM heartbeats');
  });

  afterAll(async () => {
    await app.close();
    await db.end();
  });

  it('shows each service once, with its newest heartbeat', async () => {
    expect((await send(heartbeat('food-catalog', 'DOWN', 900))).statusCode).toBe(201);
    await send(heartbeat('food-catalog'));
    await send(heartbeat('game-engine', 'DOWN', 7));

    const all = (await get('/status')).json();
    expect(all).toHaveLength(2);
    expect(all[0]).toMatchObject({ imeStoritve: 'food-catalog', status: 'UP', odzivniCasMs: 42 });
    expect(all[1]).toMatchObject({ imeStoritve: 'game-engine', status: 'DOWN', odzivniCasMs: 7 });
  });

  it('shows a service as DOWN when its last heartbeat is older than 3 minutes', async () => {
    await send(heartbeat('account'));
    await db.query("UPDATE heartbeats SET received_at = now() - interval '170 seconds'");
    expect((await get('/status')).json()[0].status).toBe('UP');

    await db.query("UPDATE heartbeats SET received_at = now() - interval '190 seconds'");
    expect((await get('/status')).json()[0].status).toBe('DOWN');
    expect((await get('/status/account')).json()).toMatchObject({ status: 'DOWN', sporoceniStatus: 'UP' });
  });

  it('lists the history of one service, newest first, at most 100', async () => {
    await db.query("INSERT INTO heartbeats (service, status, response_time_ms) SELECT 'admin', 'UP', n FROM generate_series(1, 105) n ORDER BY n");
    await send(heartbeat('leaderboard'));

    const history = (await get('/status/admin/history')).json();
    expect(history).toHaveLength(100);
    expect(history[0].odzivniCasMs).toBe(105);
  });

  it('answers 404 for a service that never sent a heartbeat', async () => {
    expect((await get('/status/unknown')).statusCode).toBe(404);
    expect((await get('/status/unknown/history')).statusCode).toBe(404);
  });

  it('rejects an invalid heartbeat', async () => {
    expect((await send(heartbeat('account', 'MAYBE'))).statusCode).toBe(400);
    expect((await send(heartbeat('account', 'UP', -1))).statusCode).toBe(400);
    expect((await send({ status: 'UP', odzivniCasMs: 1 })).statusCode).toBe(400);
  });

  it('allows calls from a web page on another address', async () => {
    const res = await app.inject({ method: 'GET', url: '/status', headers: { origin: 'http://localhost:5173' } });
    expect(res.headers['access-control-allow-origin']).toBe('*');
  });
});
