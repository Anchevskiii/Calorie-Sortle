import { randomUUID } from 'node:crypto';
import { connect } from 'amqplib';
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from './app.js';
import { QUEUE } from './rabbitmq.js';

try {
  process.loadEnvFile();
} catch {
  // no .env file
}

// These tests need a real PostgreSQL and RabbitMQ just for testing (both are emptied by the tests).
// Without DATABASE_URL_TEST and RABBITMQ_URL_TEST they are skipped.
const databaseUrl = process.env.DATABASE_URL_TEST;
const rabbitUrl = process.env.RABBITMQ_URL_TEST;
const EXCHANGE = 'caloriesort.logs';
const correlationId = '550e8400-e29b-41d4-a716-446655440000';
const today = () => new Date().toISOString().slice(0, 10);

/** A log the way the shared package @caloriesort/logging publishes it. */
function gatewayLog(timestamp: string, message: string) {
  return { timestamp, level: 'INFO', service: 'api-gateway', correlationId, message, method: 'GET', url: 'http://api-gateway:3000/health', statusCode: 200, durationMs: 3 };
}

describe.skipIf(!databaseUrl || !rabbitUrl)('Logger service', () => {
  let db: pg.Pool;
  let app: Awaited<ReturnType<typeof buildApp>>;

  /** Publishes messages to the exchange like the other services do. */
  async function publish(messages: { body: object | string; messageId?: string }[]) {
    const connection = await connect(rabbitUrl!);
    const channel = await connection.createConfirmChannel();
    for (const { body, messageId = randomUUID() } of messages) {
      const content = typeof body === 'string' ? body : JSON.stringify(body);
      channel.publish(EXCHANGE, '', Buffer.from(content), { contentType: 'application/json', persistent: true, messageId, correlationId });
    }
    await channel.waitForConfirms();
    await connection.close();
  }

  const transfer = async () => (await app.inject({ method: 'POST', url: '/logs' })).json();
  const logsOfToday = async () => (await app.inject({ method: 'GET', url: `/logs/${today()}/${today()}` })).json();

  beforeAll(async () => {
    // The same exchange, queue and binding that Compose creates from rabbitmq/definitions.json.
    const connection = await connect(rabbitUrl!);
    const channel = await connection.createChannel();
    await channel.assertExchange(EXCHANGE, 'fanout', { durable: true });
    await channel.assertQueue(QUEUE, { durable: true });
    await channel.bindQueue(QUEUE, EXCHANGE, '');
    await channel.purgeQueue(QUEUE);
    await connection.close();

    db = new pg.Pool({ connectionString: databaseUrl });
    app = await buildApp(db, rabbitUrl!);
  });

  beforeEach(async () => {
    await transfer(); // empties the queue
    await db.query('DELETE FROM logs');
  });

  afterAll(async () => {
    await app.close();
    await db.end();
  });

  it('moves the logs from the queue into the database and lists them by the day of the transfer', async () => {
    const { method, url, statusCode, durationMs, ...startUp } = gatewayLog('2026-12-01T09:00:00.000Z', 'Service started');
    await publish([
      { body: gatewayLog('2026-12-01T09:00:05.000Z', 'HTTP request completed') },
      { body: startUp }, // happened 5 s earlier, so it is listed first
      { body: 'not JSON' },
    ]);

    expect(await transfer()).toEqual({ transferred: 3 });
    expect(await transfer()).toEqual({ transferred: 0 }); // the queue is empty now

    // The events happened on 1 December, but they were moved today, and GET looks at the day of the transfer.
    const logs = await logsOfToday();
    expect(logs.map((l: { message: string | null }) => l.message)).toEqual(['Service started', 'HTTP request completed', null]);
    expect(logs[1]).toMatchObject({ service: 'api-gateway', correlationId, method: 'GET', statusCode: 200, raw: null });
    expect(logs[0]).toMatchObject({ method: null, url: null }); // the start-up log has no HTTP fields
    expect(logs[2]).toMatchObject({ raw: 'not JSON', timestamp: null, service: null }); // an invalid message is kept as it came
    expect((await app.inject({ method: 'GET', url: '/logs/2026-12-01/2026-12-01' })).json()).toEqual([]);
  });

  it('saves a message delivered twice only once, but keeps different logs of the same request', async () => {
    const messageId = randomUUID();
    await publish([{ body: gatewayLog(new Date().toISOString(), 'first'), messageId }]);
    await transfer();
    await publish([
      { body: gatewayLog(new Date().toISOString(), 'first'), messageId }, // the same message again
      { body: gatewayLog(new Date().toISOString(), 'second') }, // same correlation ID, new messageId
    ]);
    expect(await transfer()).toEqual({ transferred: 2 });
    expect((await logsOfToday()).map((l: { message: string }) => l.message)).toEqual(['first', 'second']);
  });

  it('deletes only the stored logs: messages waiting in RabbitMQ stay there', async () => {
    await publish([{ body: gatewayLog(new Date().toISOString(), 'stored') }]);
    await transfer();
    await publish([{ body: gatewayLog(new Date().toISOString(), 'waiting') }]);

    expect((await app.inject({ method: 'DELETE', url: '/logs' })).json()).toEqual({ deleted: 1 });
    expect(await logsOfToday()).toEqual([]);
    expect(await transfer()).toEqual({ transferred: 1 });
    expect((await logsOfToday()).map((l: { message: string }) => l.message)).toEqual(['waiting']);
  });

  it('puts the message back into the queue when the database fails', async () => {
    await publish([{ body: gatewayLog(new Date().toISOString(), 'kept') }]);
    await db.query('ALTER TABLE logs RENAME TO logs_offline'); // every INSERT fails now
    try {
      expect((await app.inject({ method: 'POST', url: '/logs' })).statusCode).toBe(503);
    } finally {
      await db.query('ALTER TABLE logs_offline RENAME TO logs');
    }
    expect(await transfer()).toEqual({ transferred: 1 });
  });

  it('rejects dates that do not exist or are in the wrong order', async () => {
    expect((await app.inject({ method: 'GET', url: '/logs/2026-02-31/2026-03-01' })).statusCode).toBe(400);
    expect((await app.inject({ method: 'GET', url: '/logs/yesterday/today' })).statusCode).toBe(400);
    expect((await app.inject({ method: 'GET', url: '/logs/2026-12-13/2026-12-12' })).statusCode).toBe(400);
  });

  it('answers 503 when RabbitMQ is not reachable', async () => {
    const offline = await buildApp(db, 'amqp://guest:guest@127.0.0.1:1');
    expect((await offline.inject({ method: 'POST', url: '/logs' })).statusCode).toBe(503);
    await offline.close();
  });
});
