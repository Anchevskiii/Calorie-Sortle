import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from './app.module.js';
import { AppConfig } from './config.js';
import { setupApp } from './setup-app.js';

// No database needed: Prisma only connects on the first query, so an unreachable address is fine.
describe('Game Engine app (no database)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AppConfig)
      .useValue(new AppConfig('postgresql://nobody:none@127.0.0.1:1/none', 1, 'http://127.0.0.1:1', undefined, 'Europe/Ljubljana', 0))
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    setupApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /openapi.json documents every route with a tag, summary, description and responses', async () => {
    const doc = (await request(app.getHttpServer()).get('/openapi.json')).body;
    expect(Object.keys(doc.paths).sort()).toEqual([
      '/games',
      '/games/daily',
      '/games/daily/{date}',
      '/games/{id}',
      '/games/{id}/rounds/current',
      '/games/{id}/rounds/{n}/answer',
      '/health',
      '/settings',
    ]);
    for (const path of Object.values(doc.paths) as Record<string, { tags: string[]; summary: string; description: string; responses: object }>[]) {
      for (const op of Object.values(path)) {
        expect(op.tags.length).toBeGreaterThan(0);
        expect(op.summary).toBeTruthy();
        expect(op.description).toBeTruthy();
        expect(Object.keys(op.responses).length).toBeGreaterThan(0);
      }
    }
  });

  it('documents at least two GET, POST, PUT and DELETE operations (assignment 2)', async () => {
    const doc = (await request(app.getHttpServer()).get('/openapi.json')).body;
    const count = (method: string) => Object.values(doc.paths).filter((p) => method in (p as object)).length;
    expect(count('get')).toBeGreaterThanOrEqual(2);
    expect(count('post')).toBeGreaterThanOrEqual(2);
    expect(count('put')).toBeGreaterThanOrEqual(2);
    expect(count('delete')).toBeGreaterThanOrEqual(2);
  });

  it('documents the player headers on player routes', async () => {
    const doc = (await request(app.getHttpServer()).get('/openapi.json')).body;
    const names = doc.paths['/games'].post.parameters.map((p: { name: string }) => p.name);
    expect(names).toEqual(expect.arrayContaining(['X-User-Id', 'X-User-Name']));
  });

  it('answers 401 when the player headers are missing', async () => {
    const res = await request(app.getHttpServer()).post('/games').send({ mode: 'classic' });
    expect(res.status).toBe(401);
  });

  it('answers 503 on /health when the database is unreachable', async () => {
    const res = await request(app.getHttpServer()).get('/health');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'error', database: 'unreachable' });
  });
});
