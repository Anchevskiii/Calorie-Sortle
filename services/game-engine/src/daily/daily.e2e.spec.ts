import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, testDatabaseUrl, type TestContext } from '../test/test-app.js';

type Round = { number: number; difficulty: string; criterion: string; foods: { id: number }[] };
const correct = (round: Round) => round.foods.map((f) => f.id).sort((a, b) => a - b);

describe.skipIf(!testDatabaseUrl)('daily challenge (test database, fake Food Catalog)', () => {
  let ctx: TestContext;
  const ana = () => ctx.as('user-ana', 'Ana');
  const bor = () => ctx.as('user-bor', 'Bor');

  beforeAll(async () => {
    ctx = await createTestContext();
  });
  beforeEach(async () => ctx.reset());
  afterAll(async () => ctx?.close());

  it('GET /games/daily creates today’s challenge: 3 different criteria (D8)', async () => {
    const res = await ana().get('/games/daily');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ date: '2026-11-29', totalRounds: 3, played: false, game: null });
    const keys = res.body.criteria.map((c: { key: string }) => c.key);
    expect(new Set(keys).size).toBe(3);
    // easy, medium, hard
    expect(ctx.foodCatalog.requests.map((r) => r.difficulty)).toEqual(['easy', 'medium', 'hard']);
  });

  it('uses the Ljubljana date: 23:30 UTC on 29 Nov is already 30 Nov', async () => {
    ctx.clock.current = new Date('2026-11-29T23:30:00Z');
    expect((await ana().get('/games/daily')).body.date).toBe('2026-11-30');
  });

  it('gives every player the same rounds and allows one attempt per day', async () => {
    const a = await ana().post('/games', { mode: 'daily' });
    const b = await bor().post('/games', { mode: 'daily' });
    expect(a.status).toBe(201);
    expect(a.body.round.foods).toEqual(b.body.round.foods);
    expect(a.body.round).toMatchObject({ number: 1, difficulty: 'easy', totalRounds: 3 });
    expect(a.body.game).toMatchObject({ mode: 'daily', lives: null, dailyDate: '2026-11-29' });

    expect((await ana().post('/games', { mode: 'daily' })).status).toBe(409);
    expect((await ana().get('/games/daily')).body).toMatchObject({ played: true, game: { status: 'active' } });
  });

  it('ends after 3 rounds (easy, medium, hard) with difficulty multipliers and sends challengeDate', async () => {
    const started = (await ana().post('/games', { mode: 'daily' })).body;
    let round: Round = started.round;
    const difficulties: string[] = [];
    let res;
    for (let i = 0; i < 3; i++) {
      difficulties.push(round.difficulty);
      res = await ana().post(`/games/${started.game.id}/rounds/${round.number}/answer`, { order: correct(round) });
      round = res.body.nextRound;
    }
    expect(difficulties).toEqual(['easy', 'medium', 'hard']);
    expect(res!.body.game).toMatchObject({ status: 'finished', score: 10 + 15 + 20 });
    expect(res!.body.nextRound).toBeNull();

    await ctx.settle();
    expect(ctx.leaderboard.results[0]).toMatchObject({ mode: 'daily', score: 45, challengeDate: '2026-11-29' });
  });

  it('keeps the attempt used when the player ends the daily game early', async () => {
    const { game } = (await ana().post('/games', { mode: 'daily' })).body;
    expect((await ana().delete(`/games/${game.id}`)).status).toBe(204);
    expect((await ana().post('/games', { mode: 'daily' })).status).toBe(409);
  });

  describe('admin: PUT and DELETE /games/daily/:date (D23)', () => {
    const manual = {
      rounds: [
        { criterion: 'sugar', foodIds: [1, 2, 3, 4, 5] },
        { criterion: 'fat', foodIds: [10, 20, 30, 40, 50] },
        { criterion: 'fiber', foodIds: [7, 14, 21, 28, 35] },
      ],
    };

    it('sets a challenge by hand and computes the difficulty from the values', async () => {
      const set = await ctx.admin().put('/games/daily/2026-11-30', manual);
      expect(set.status).toBe(200);
      expect(set.body).toMatchObject({ date: '2026-11-30', isManual: true });
      expect(set.body.rounds.map((r: { criterion: string }) => r.criterion)).toEqual(['sugar', 'fat', 'fiber']);
      // food values 1·0.9 … 5·0.9: the smallest gap is between 4 and 5 (20 %) -> medium
      expect(set.body.rounds[0].difficulty).toBe('medium');

      ctx.clock.current = new Date('2026-11-30T09:00:00Z');
      const game = (await bor().post('/games', { mode: 'daily' })).body;
      expect(game.round.criterion).toBe('sugar');
      expect(game.round.foods.map((f: { id: number }) => f.id).sort((a: number, b: number) => a - b)).toEqual([1, 2, 3, 4, 5]);
    });

    it('refuses changes once a player started that day (409), validates the date and foods (400)', async () => {
      const admin = ctx.admin();
      await ana().post('/games', { mode: 'daily' });
      expect((await admin.put('/games/daily/2026-11-29', manual)).status).toBe(409);
      expect((await admin.delete('/games/daily/2026-11-29')).status).toBe(409);

      expect((await admin.put('/games/daily/2026-02-30', manual)).status).toBe(400);
      const unknown = { rounds: [{ ...manual.rounds[0], foodIds: [1, 2, 3, 4, 999] }, manual.rounds[1], manual.rounds[2]] };
      expect((await admin.put('/games/daily/2026-12-01', unknown)).status).toBe(400);
      expect((await admin.put('/games/daily/2026-12-01', { rounds: manual.rounds.slice(0, 2) })).status).toBe(400);
    });

    it('removes a challenge nobody started (204), 404 when there is none', async () => {
      const admin = ctx.admin();
      await admin.put('/games/daily/2026-12-24', manual);
      expect((await admin.delete('/games/daily/2026-12-24')).status).toBe(204);
      expect((await admin.delete('/games/daily/2026-12-24')).status).toBe(404);
    });
  });
});
