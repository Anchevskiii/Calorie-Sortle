import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { SettingsService } from './settings.service.js';
import { createTestContext, testDatabaseUrl, type TestContext } from '../test/test-app.js';

describe.skipIf(!testDatabaseUrl)('settings API and Leaderboard reporting (test database)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });
  beforeEach(async () => ctx.reset());
  afterAll(async () => ctx?.close());

  describe('GET / PUT /settings', () => {
    it('returns the README defaults', async () => {
      const res = await ctx.admin().get('/settings');
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ roundSize: 5, lives: 3, timedSeconds: 60, difficultyStep: 3, multiplierHard: 2 });
    });

    it('replaces the settings; new games use them, running games keep theirs', async () => {
      const running = (await ctx.as('ana').post('/games', { mode: 'classic' })).body;

      const res = await ctx.admin().put('/settings', { ...SettingsService.defaults(), lives: 5, roundSize: 4 });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ lives: 5, roundSize: 4 });

      const fresh = (await ctx.as('bor').post('/games', { mode: 'classic' })).body;
      expect(fresh.game.lives).toBe(5);
      expect(fresh.round.foods).toHaveLength(4);
      expect((await ctx.as('ana').get(`/games/${running.game.id}`)).body.lives).toBe(3);
    });

    it('validates the values (400)', async () => {
      expect((await ctx.admin().put('/settings', { ...SettingsService.defaults(), roundSize: 20 })).status).toBe(400);
      expect((await ctx.admin().put('/settings', { lives: 3 })).status).toBe(400);
    });
  });

  describe('sending results to Leaderboard (D12)', () => {
    const finishTimedGame = async () => {
      const { game } = (await ctx.as('ana').post('/games', { mode: 'timed' })).body;
      ctx.clock.advance(65_000);
      await ctx.as('ana').get(`/games/${game.id}`);
      await ctx.settle();
      return game.id as string;
    };

    it('keeps the result when Leaderboard is down and sends it later', async () => {
      ctx.leaderboard.mode = 'down';
      const id = await finishTimedGame();
      expect(await ctx.prisma.game.findUnique({ where: { id } })).toMatchObject({ status: 'finished', reported: false, reportAttempts: 1 });

      ctx.leaderboard.mode = 'accept';
      expect(await ctx.maintenance.runOnce()).toMatchObject({ reported: 1 });
      expect(await ctx.prisma.game.findUnique({ where: { id } })).toMatchObject({ reported: true });
      expect(ctx.leaderboard.results).toHaveLength(1);
    });

    it('does not retry a result Leaderboard refused for good (4xx)', async () => {
      ctx.leaderboard.mode = 'reject';
      const id = await finishTimedGame();
      const row = await ctx.prisma.game.findUnique({ where: { id } });
      expect(row?.reportError).toContain('409');

      ctx.leaderboard.mode = 'accept';
      expect(await ctx.maintenance.runOnce()).toMatchObject({ reported: 0 });
    });
  });

  it('GET /health reports ok when the database is reachable', async () => {
    expect((await ctx.admin().get('/health')).body).toEqual({ status: 'ok', database: 'ok' });
  });
});
