import Fastify, { type FastifyServerOptions } from 'fastify';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { GetMessage } from 'amqplib';
import type pg from 'pg';
import { Type, type TSchema } from 'typebox';
import { readLogEntry } from './log-entry.js';
import { takeAllLogs } from './rabbitmq.js';

const CREATE_TABLE = `
  CREATE TABLE IF NOT EXISTS logs (
    id             SERIAL PRIMARY KEY,
    message_id     TEXT UNIQUE,                   -- AMQP messageId: the same message delivered twice is saved once
    timestamp      TIMESTAMPTZ,                   -- when it happened in the service
    level          TEXT,
    service        TEXT,
    correlation_id TEXT,
    message        TEXT,
    method         TEXT,                          -- method, url, status_code and duration_ms only for an HTTP call
    url            TEXT,
    status_code    INTEGER,
    duration_ms    DOUBLE PRECISION,
    raw            TEXT,                          -- only for an invalid message: its body as it came, all other fields are NULL
    imported_at    TIMESTAMPTZ NOT NULL DEFAULT now()  -- when POST /logs moved it here
  );
  CREATE INDEX IF NOT EXISTS logs_imported_at ON logs (imported_at)`;

const Nullable = <T extends TSchema>(schema: T) => Type.Union([schema, Type.Null()]);
const ErrorSchema = Type.Object({ statusCode: Type.Integer(), error: Type.String(), message: Type.String() });
const Day = Type.String({ pattern: '^\\d{4}-\\d{2}-\\d{2}$', examples: ['2026-12-13'] });
const LogSchema = Type.Object({
  id: Type.Integer(),
  messageId: Nullable(Type.String()),
  timestamp: Nullable(Type.String({ format: 'date-time' })),
  level: Nullable(Type.String()),
  service: Nullable(Type.String()),
  correlationId: Nullable(Type.String()),
  message: Nullable(Type.String()),
  method: Nullable(Type.String()),
  url: Nullable(Type.String()),
  statusCode: Nullable(Type.Integer()),
  durationMs: Nullable(Type.Number()),
  raw: Nullable(Type.String()),
  importedAt: Type.String({ format: 'date-time' }),
});

const httpError = (statusCode: number, message: string) => Object.assign(new Error(message), { statusCode });

/** Builds the service: creates the table if needed and registers the routes. */
export async function buildApp(db: pg.Pool, rabbitUrl: string, options: FastifyServerOptions = {}) {
  await db.query(CREATE_TABLE);

  const app = Fastify(options).withTypeProvider<TypeBoxTypeProvider>();
  await app.register(swagger, {
    openapi: { info: { title: 'Logger API', version: '0.1.0', description: 'Collects the logs of all CalorieSortle services from RabbitMQ.' } },
  });
  await app.register(swaggerUi, { routePrefix: '/docs' });
  app.get('/openapi.json', { schema: { hide: true } }, async () => app.swagger());

  app.get('/health', async () => {
    await db.query('SELECT 1');
    return { status: 'ok' };
  });

  app.post(
    '/logs',
    {
      schema: {
        summary: 'Move all logs waiting in the RabbitMQ queue into the database',
        response: { 200: Type.Object({ transferred: Type.Integer() }), 503: ErrorSchema },
      },
    },
    async () => {
      try {
        const transferred = await takeAllLogs(rabbitUrl, (message) => saveMessage(db, message));
        return { transferred };
      } catch (err) {
        throw httpError(503, `Logs could not be transferred: ${(err as Error).message}`);
      }
    },
  );

  app.get(
    '/logs/:from/:to',
    {
      schema: {
        summary: 'Logs moved into the database between two days (both included), ordered by when they happened',
        params: Type.Object({ from: Day, to: Day }),
        response: { 200: Type.Array(LogSchema), 400: ErrorSchema },
      },
    },
    async (request) => {
      const from = parseDay(request.params.from);
      const to = parseDay(request.params.to);
      if (from > to) throw httpError(400, 'from must not be after to');
      const dayAfterTo = new Date(to.getTime() + 24 * 60 * 60 * 1000);

      const { rows } = await db.query(
        `SELECT * FROM logs WHERE imported_at >= $1 AND imported_at < $2 ORDER BY timestamp, id`,
        [from, dayAfterTo],
      );
      return rows.map((row) => ({
        id: row.id,
        messageId: row.message_id,
        timestamp: row.timestamp?.toISOString() ?? null,
        level: row.level,
        service: row.service,
        correlationId: row.correlation_id,
        message: row.message,
        method: row.method,
        url: row.url,
        statusCode: row.status_code,
        durationMs: row.duration_ms,
        raw: row.raw,
        importedAt: row.imported_at.toISOString(),
      }));
    },
  );

  app.delete(
    '/logs',
    {
      schema: {
        summary: 'Delete all stored logs (messages still waiting in RabbitMQ stay there)',
        response: { 200: Type.Object({ deleted: Type.Integer() }) },
      },
    },
    async () => {
      const result = await db.query('DELETE FROM logs');
      return { deleted: result.rowCount ?? 0 };
    },
  );

  return app;
}

/**
 * Saves one message. If a message with the same messageId is already saved, nothing changes.
 * An invalid message is saved too (only its body in `raw`), so it does not stay stuck in the queue.
 */
async function saveMessage(db: pg.Pool, message: GetMessage): Promise<void> {
  const body = message.content.toString();
  const { messageId, correlationId } = message.properties;
  const log = readLogEntry(body, correlationId);
  await db.query(
    `INSERT INTO logs (message_id, timestamp, level, service, correlation_id, message, method, url, status_code, duration_ms, raw)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     ON CONFLICT (message_id) DO NOTHING`,
    [
      typeof messageId === 'string' ? messageId : null,
      log?.timestamp, log?.level, log?.service, log?.correlationId, log?.message,
      log?.method, log?.url, log?.statusCode, log?.durationMs,
      log ? null : body,
    ],
  );
}

/** "2026-12-13" -> midnight UTC of that day. Rejects days that do not exist, e.g. 2026-02-31. */
function parseDay(day: string): Date {
  const date = new Date(`${day}T00:00:00Z`);
  // JavaScript would quietly turn 2026-02-31 into 3 March, so check that the day stayed the same.
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day) {
    throw httpError(400, `${day} is not a valid date`);
  }
  return date;
}
