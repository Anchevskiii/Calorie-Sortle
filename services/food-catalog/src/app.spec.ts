import { Logger, type LogEntry } from '@caloriesort/logging';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildApp, type App } from './app.js';
import { createPrisma } from './db.js';
import { UsdaClient } from './usda/usda.client.js';

// These routes do not touch the database. Prisma only connects on the first query,
// so an unreachable address is fine here.
describe('Food Catalog app (no database)', () => {
  let app: App;

  beforeAll(async () => {
    app = await buildApp({
      prisma: createPrisma('postgresql://nobody:none@127.0.0.1:1/none'),
      usda: new UsdaClient(undefined),
      fastify: { logger: false },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /criteria lists the five criteria without internal USDA IDs', async () => {
    const res = await app.inject({ method: 'GET', url: '/criteria' });
    expect(res.statusCode).toBe(200);

    const body = res.json();
    expect(body.map((c: { key: string }) => c.key)).toEqual(['calories', 'protein', 'fat', 'sugar', 'fiber']);
    expect(body[0]).toEqual({ key: 'calories', nameSl: 'Kalorije', unit: 'kcal' });
  });

  it('GET /openapi.json documents every route with a tag, summary, description and responses', async () => {
    const res = await app.inject({ method: 'GET', url: '/openapi.json' });
    expect(res.statusCode).toBe(200);

    const doc = res.json();
    expect(doc.openapi).toBe('3.1.0');
    expect(Object.keys(doc.paths).sort()).toEqual([
      '/categories',
      '/categories/{id}',
      '/criteria',
      '/foods',
      '/foods/import',
      '/foods/sample',
      '/foods/{id}',
      '/health',
      '/usda/search',
    ]);

    const operations = Object.values(doc.paths).flatMap((path) => Object.values(path as Record<string, unknown>));
    for (const op of operations as { tags: string[]; summary: string; description: string; responses: object }[]) {
      expect(op.tags.length).toBeGreaterThan(0);
      expect(op.summary).toBeTruthy();
      expect(op.description).toBeTruthy();
      expect(Object.keys(op.responses).length).toBeGreaterThan(0);
    }
  });

  it('documents at least two GET, POST, PUT and DELETE operations (assignment 2)', async () => {
    const doc = (await app.inject({ method: 'GET', url: '/openapi.json' })).json();
    const count = (method: string) => Object.values(doc.paths).filter((p) => method in (p as object)).length;
    expect(count('get')).toBeGreaterThanOrEqual(2);
    expect(count('post')).toBeGreaterThanOrEqual(2);
    expect(count('put')).toBeGreaterThanOrEqual(2);
    expect(count('delete')).toBeGreaterThanOrEqual(2);
  });

  it('answers 503 on /usda/search when no USDA key is configured', async () => {
    const res = await app.inject({ method: 'GET', url: '/usda/search?q=mango' });
    expect(res.statusCode).toBe(503);
    expect(res.json().message).toContain('USDA_API_KEY');
  });

  it('answers 503 on /health when the database is unreachable', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toEqual({ status: 'error', database: 'unreachable' });
  });
});

describe('Food Catalog logging (task 4)', () => {
  const correlationId = '550e8400-e29b-41d4-a716-446655440000';
  // Instead of RabbitMQ, the logs are collected in an array.
  const published: LogEntry[] = [];
  let app: App;

  beforeAll(async () => {
    const logger = new Logger('food-catalog', { publish: async (entry) => void published.push(entry), close: async () => {} });
    app = await buildApp({
      prisma: createPrisma('postgresql://nobody:none@127.0.0.1:1/none'),
      usda: new UsdaClient(undefined),
      logger,
      fastify: { logger: false },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('keeps the correlation ID from the header, returns it and logs the request with it', async () => {
    published.length = 0;
    const res = await app.inject({ method: 'GET', url: '/criteria?x=1', headers: { 'X-Correlation-ID': correlationId } });
    expect(res.headers['x-correlation-id']).toBe(correlationId);

    await vi.waitFor(() => expect(published).toHaveLength(1));
    expect(published[0]).toMatchObject({
      service: 'food-catalog',
      level: 'INFO',
      correlationId,
      method: 'GET',
      url: 'http://localhost/criteria', // without the query string
      statusCode: 200,
    });
  });

  it('creates a new correlation ID when the header is missing or not a UUID, and logs errors as WARN', async () => {
    published.length = 0;
    const res = await app.inject({ method: 'GET', url: '/usda/search?q=x', headers: { 'X-Correlation-ID': 'not-a-uuid' } });
    const newId = res.headers['x-correlation-id'];
    expect(newId).toMatch(/^[0-9a-f-]{36}$/);
    expect(newId).not.toBe('not-a-uuid');

    await vi.waitFor(() => expect(published).toHaveLength(1));
    expect(published[0]).toMatchObject({ correlationId: newId, statusCode: 400, level: 'WARN' });
  });

  it('does not log the Docker health check', async () => {
    published.length = 0;
    await app.inject({ method: 'GET', url: '/health' });
    await app.inject({ method: 'GET', url: '/criteria' });
    await vi.waitFor(() => expect(published).toHaveLength(1));
    expect(published[0].url).toContain('/criteria');
  });
});
