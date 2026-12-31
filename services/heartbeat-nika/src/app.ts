import cors from '@fastify/cors';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import Fastify, { type FastifyServerOptions } from 'fastify';
import type pg from 'pg';
import { Type } from 'typebox';

/** Services send a heartbeat every 60 s, so a service is DOWN after about three missed heartbeats. */
const DOWN_AFTER_MS = 3 * 60 * 1000;
const HISTORY_LIMIT = 100;

const CREATE_TABLE = `
  CREATE TABLE IF NOT EXISTS heartbeats (
    id               BIGSERIAL PRIMARY KEY,
    service          TEXT NOT NULL,
    status           TEXT NOT NULL,                       -- what the service reported: UP or DOWN
    response_time_ms DOUBLE PRECISION NOT NULL,
    received_at      TIMESTAMPTZ NOT NULL DEFAULT now()   -- our clock, so a wrong clock in a service does not matter
  )`;

// The JSON field names are Slovenian
const ServiceName = Type.String({ minLength: 1, maxLength: 100, examples: ['food-catalog'] });
const Status = Type.Union([Type.Literal('UP'), Type.Literal('DOWN')]);
const ResponseTime = Type.Number({ minimum: 0, examples: [42] });
const Time = Type.String({ format: 'date-time' });
const ErrorSchema = Type.Object({ statusCode: Type.Integer(), error: Type.String(), message: Type.String() });

const HeartbeatSchema = Type.Object({ imeStoritve: ServiceName, status: Status, odzivniCasMs: ResponseTime });
const HistorySchema = Type.Object({ status: Status, odzivniCasMs: ResponseTime, prejetoOb: Time });
const ServiceStatusSchema = Type.Object({ imeStoritve: ServiceName, status: Status, zadnjiHeartbeat: Time, odzivniCasMs: ResponseTime });
const ServiceDetailsSchema = Type.Object({
  ...ServiceStatusSchema.properties,
  sporoceniStatus: Status, // what the service itself last reported; status is also DOWN when it went silent
});
const ServiceParams = Type.Object({ imeStoritve: ServiceName });

interface HeartbeatRow {
  service: string;
  status: 'UP' | 'DOWN';
  response_time_ms: number;
  received_at: Date;
}

const notFound = (service: string) => Object.assign(new Error(`No heartbeats from service ${service}`), { statusCode: 404 });

/** Turns the last heartbeat of a service into its current status. */
function currentStatus(last: HeartbeatRow) {
  const silent = Date.now() - last.received_at.getTime() > DOWN_AFTER_MS;
  return {
    imeStoritve: last.service,
    status: silent ? ('DOWN' as const) : last.status,
    zadnjiHeartbeat: last.received_at.toISOString(),
    odzivniCasMs: last.response_time_ms,
  };
}

/** Builds the service: creates the table if needed and registers the routes. */
export async function buildApp(db: pg.Pool, options: FastifyServerOptions = {}) {
  await db.query(CREATE_TABLE);

  const app = Fastify(options).withTypeProvider<TypeBoxTypeProvider>();
  await app.register(cors); // the status page in the browser calls this service from another address
  await app.register(swagger, {
    openapi: { info: { title: 'Heartbeat API (Nika)', version: '0.1.0', description: 'Shows which CalorieSortle services are up, based on the heartbeats they send.' } },
  });
  await app.register(swaggerUi, { routePrefix: '/docs' });
  app.get('/openapi.json', { schema: { hide: true } }, async () => app.swagger());

  // Does not query the database: the provider calls this often, which would never let a free cloud database sleep.
  app.get('/health', { schema: { summary: 'Is this service running' } }, async () => ({ status: 'ok' }));

  app.post(
    '/heartbeats',
    {
      schema: {
        summary: 'Record a heartbeat of a service',
        body: HeartbeatSchema,
        response: { 201: HistorySchema, 400: ErrorSchema },
      },
    },
    async (request, reply) => {
      const { imeStoritve, status, odzivniCasMs } = request.body;
      const { rows } = await db.query<HeartbeatRow>(
        'INSERT INTO heartbeats (service, status, response_time_ms) VALUES ($1, $2, $3) RETURNING *',
        [imeStoritve, status, odzivniCasMs],
      );
      return reply.code(201).send({ status, odzivniCasMs, prejetoOb: rows[0]!.received_at.toISOString() });
    },
  );

  app.get(
    '/status',
    { schema: { summary: 'Current status of all services', response: { 200: Type.Array(ServiceStatusSchema) } } },
    async () => {
      // DISTINCT ON keeps only the first row of each service: the newest one, because of ORDER BY.
      const { rows } = await db.query<HeartbeatRow>('SELECT DISTINCT ON (service) * FROM heartbeats ORDER BY service, id DESC');
      return rows.map(currentStatus);
    },
  );

  app.get(
    '/status/:imeStoritve',
    {
      schema: {
        summary: 'Details and last heartbeat of one service',
        params: ServiceParams,
        response: { 200: ServiceDetailsSchema, 404: ErrorSchema },
      },
    },
    async (request) => {
      const { imeStoritve } = request.params;
      const { rows } = await db.query<HeartbeatRow>('SELECT * FROM heartbeats WHERE service = $1 ORDER BY id DESC LIMIT 1', [imeStoritve]);
      const last = rows[0];
      if (!last) throw notFound(imeStoritve);
      return { ...currentStatus(last), sporoceniStatus: last.status };
    },
  );

  app.get(
    '/status/:imeStoritve/history',
    {
      schema: {
        summary: `Last ${HISTORY_LIMIT} heartbeats of one service, newest first`,
        params: ServiceParams,
        response: { 200: Type.Array(HistorySchema), 404: ErrorSchema },
      },
    },
    async (request) => {
      const { imeStoritve } = request.params;
      const { rows } = await db.query<HeartbeatRow>('SELECT * FROM heartbeats WHERE service = $1 ORDER BY id DESC LIMIT $2', [imeStoritve, HISTORY_LIMIT]);
      if (rows.length === 0) throw notFound(imeStoritve);
      return rows.map((row) => ({ status: row.status, odzivniCasMs: row.response_time_ms, prejetoOb: row.received_at.toISOString() }));
    },
  );

  return app;
}
