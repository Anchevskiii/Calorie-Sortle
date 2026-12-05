import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../app.module';
import { PrismaService } from '../database/prisma.service';
import { setupApp } from '../setup-app';

const databaseUrl = process.env.DATABASE_URL_TEST;
const gameId = randomUUID();
const payload = {
  gameId,
  userId: 'player-1',
  username: 'ana',
  mode: 'classic',
  score: 10,
  playedAt: '2026-11-29T12:00:00Z',
  rounds: [{ criterion: 'protein', correct: true, shownFoodIds: [12, 18, 24, 30], misplacedFoodIds: [] }],
};

describe('Leaderboard API', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const mainDatabaseUrl = process.env.DATABASE_URL;
    if (databaseUrl && databaseUrl === mainDatabaseUrl) {
      throw new Error('DATABASE_URL_TEST must point to a separate test database');
    }

    process.env.DATABASE_URL = databaseUrl ?? 'postgresql://test@127.0.0.1:1/test';
    try {
      const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
      app = module.createNestApplication();
      prisma = app.get(PrismaService);
      setupApp(app);
      await app.init();
    } finally {
      if (mainDatabaseUrl === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = mainDatabaseUrl;
    }
  });

  afterAll(async () => {
    await app?.close();
  });

  it('documents the internal result operations and their responses', async () => {
    const response = await request(app.getHttpServer()).get('/openapi.json').expect(200);
    expect(Object.keys(response.body.paths['/results'].post.responses).sort()).toEqual(['200', '201', '400', '409']);
    expect(Object.keys(response.body.paths['/results/{id}'].delete.responses).sort()).toEqual(['204', '400', '404']);
  });

  it('rejects unknown modes, invalid dates and misplaced foods outside the round', async () => {
    const server = request(app.getHttpServer());
    await server.post('/results').send({ ...payload, mode: 'practice' }).expect(400);
    await server.post('/results').send({ ...payload, mode: 'daily', challengeDate: '2026-02-29' }).expect(400);
    await server.post('/results').send({ ...payload, mode: 'daily' }).expect(400);
    await server.post('/results').send({ ...payload, challengeDate: '2026-11-29' }).expect(400);
    await server.post('/results').send({
      ...payload,
      rounds: [{ ...payload.rounds[0], correct: false, misplacedFoodIds: [999] }],
    }).expect(400);
    await server.delete('/results/invalid').expect(400);
  });

  it.skipIf(!databaseUrl)('stores concurrent retries once, detects conflicts and deletes rounds', async () => {
    const server = request(app.getHttpServer());
    try {
      const responses = await Promise.all([
        server.post('/results').send(payload),
        server.post('/results').send({ ...payload, playedAt: '2026-11-29T13:00:00+01:00' }),
      ]);
      expect(responses.map((response) => response.status).sort()).toEqual([200, 201]);
      const id: string = responses[0].body.id;
      expect(responses[1].body).toEqual({ id });
      await server.post('/results').send({ ...payload, score: 11 }).expect(409);
      expect(await prisma.result.count({ where: { gameId } })).toBe(1);
      expect(await prisma.resultRound.count({ where: { resultId: id } })).toBe(1);

      await server.delete(`/results/${id}`).expect(204);
      await server.delete(`/results/${id}`).expect(404);
      expect(await prisma.resultRound.count({ where: { resultId: id } })).toBe(0);
    } finally {
      await prisma.result.deleteMany({ where: { gameId } });
    }
  });
});
