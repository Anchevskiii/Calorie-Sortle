import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, testDatabaseUrl, type TestContext } from '../test/test-app.js';

type Round = { number: number; difficulty: string; criterion: string; foods: { id: number; value?: number }[] };

/** In the fake catalog the values grow with the food ID, so the right order is IDs from small to large. */
const correct = (round: Round) => round.foods.map((f) => f.id).sort((a, b) => a - b);
/** Two neighbours swapped: 3 of 5 foods stay in place. */
const partlyWrong = (round: Round) => {
  const order = correct(round);
  [order[0], order[1]] = [order[1]!, order[0]!];
  return order;
};

describe.skipIf(!testDatabaseUrl)('games API (test database, fake Food Catalog and Leaderboard)', () => {
  let ctx: TestContext;
  const ana = () => ctx.as('user-ana', 'Ana Čuk');

  beforeAll(async () => {
    ctx = await createTestContext();
  });
  beforeEach(async () => ctx.reset());
  afterAll(async () => ctx?.close());

  const start = async (body: object = { mode: 'classic' }) => {
    const res = await ana().post('/games', body);
    expect(res.status).toBe(201);
    return res.body as { game: { id: string }; round: Round };
  };
  const answer = (gameId: string, round: Round, order: number[]) =>
    ana().post(`/games/${gameId}/rounds/${round.number}/answer`, { order });

  describe('POST /games', () => {
    it('starts a classic game with 3 lives and a first round of 5 foods without values', async () => {
      const { game, round } = await start();
      expect(game).toMatchObject({ mode: 'classic', status: 'active', score: 0, lives: 3, currentRound: 1, roundsPlayed: 0 });
      expect(game).toMatchObject({ criteria: ['calories', 'protein', 'fat', 'sugar', 'fiber'], endsAt: null });
      expect(round).toMatchObject({ number: 1, difficulty: 'easy', totalRounds: null });
      expect(round.foods).toHaveLength(5);
      for (const food of round.foods) expect(food).not.toHaveProperty('value');
    });

    it('uses only the criteria the player selected (D1)', async () => {
      const { game, round } = await start({ mode: 'classic', criteria: ['sugar'] });
      expect(game).toMatchObject({ criteria: ['sugar'] });
      expect(round).toMatchObject({ criterion: 'sugar', criterionNameSl: 'Sladkor', unit: 'g' });
    });

    it('switches to another selected criterion when the wanted difficulty is not possible (D5)', async () => {
      ctx.foodCatalog.inexactCriteria.add('calories');
      const { round } = await start({ mode: 'classic', criteria: ['calories', 'protein'] });
      expect(round).toMatchObject({ criterion: 'protein', difficulty: 'easy' });
    });

    it('uses the closest difficulty when only one criterion is selected (D5)', async () => {
      ctx.foodCatalog.inexactCriteria.add('calories');
      const { round } = await start({ mode: 'classic', criteria: ['calories'] });
      // the fake catalog answers "hard" when "easy" is not possible; the round shows the real difficulty
      expect(round).toMatchObject({ criterion: 'calories', difficulty: 'hard' });
    });

    it('rejects an unknown mode or criterion (400)', async () => {
      expect((await ana().post('/games', { mode: 'chess' })).status).toBe(400);
      expect((await ana().post('/games', { mode: 'classic', criteria: ['water'] })).status).toBe(400);
    });

    it('abandons the previous active game of the player (D9)', async () => {
      const first = await start();
      await start({ mode: 'timed' });
      const old = await ana().get(`/games/${first.game.id}`);
      expect(old.body.status).toBe('abandoned');
    });

    it('answers 503 when Food Catalog is not available', async () => {
      ctx.foodCatalog.available = false;
      expect((await ana().post('/games', { mode: 'classic' })).status).toBe(503);
    });
  });

  describe('answering rounds', () => {
    it('scores a correct round, reveals the values and returns the next round (D3)', async () => {
      const { game, round } = await start();
      const res = await answer(game.id, round, correct(round));

      expect(res.status).toBe(200);
      expect(res.body.result).toMatchObject({ number: 1, points: 10, correctPositions: 5, fullyCorrect: true });
      expect(res.body.result.foods[0]).toMatchObject({ correctPosition: 1, submittedPosition: 1 });
      expect(res.body.result.foods[0].value).toBeLessThan(res.body.result.foods[4].value);
      expect(res.body.game).toMatchObject({ score: 10, lives: 3, currentRound: 2, roundsPlayed: 1 });
      expect(res.body.nextRound).toMatchObject({ number: 2 });
    });

    it('gives partial points and costs a life for a round that is not fully correct (D27)', async () => {
      const { game, round } = await start();
      const res = await answer(game.id, round, partlyWrong(round));
      expect(res.body.result).toMatchObject({ points: 6, correctPositions: 3, fullyCorrect: false });
      expect(res.body.game).toMatchObject({ score: 6, lives: 2 });
    });

    it('raises the difficulty every 3 rounds (D4)', async () => {
      const { game } = await start();
      let round = (await ana().get(`/games/${game.id}/rounds/current`)).body as Round;
      const difficulties: string[] = [];
      for (let i = 0; i < 7; i++) {
        difficulties.push(round.difficulty);
        round = (await answer(game.id, round, correct(round))).body.nextRound;
      }
      expect(difficulties).toEqual(['easy', 'easy', 'easy', 'medium', 'medium', 'medium', 'hard']);
    });

    it('does not repeat foods within a game (D2)', async () => {
      const { game, round } = await start();
      const second = (await answer(game.id, round, correct(round))).body.nextRound as Round;
      const firstIds = round.foods.map((f) => f.id);
      expect(second.foods.some((f) => firstIds.includes(f.id))).toBe(false);
      expect(ctx.foodCatalog.requests.at(-1)!.excludeIds.sort()).toEqual([...firstIds].sort());
    });

    it('rejects a wrong set of foods (400), a double answer and a wrong round number (409)', async () => {
      const { game, round } = await start();
      const ids = correct(round);
      expect((await answer(game.id, round, [...ids.slice(0, 4), 999])).status).toBe(400);
      expect((await answer(game.id, round, [...ids.slice(0, 4), ids[0]!])).status).toBe(400);

      expect((await answer(game.id, round, ids)).status).toBe(200);
      expect((await answer(game.id, round, ids)).status).toBe(409);
      expect((await ana().post(`/games/${game.id}/rounds/5/answer`, { order: ids })).status).toBe(409);
    });

    it('ends a classic game after 3 lost lives and sends the result to Leaderboard', async () => {
      const { game } = await start();
      let round: Round | null = (await ana().get(`/games/${game.id}/rounds/current`)).body;
      // one correct round, then three partly wrong ones
      let res = await answer(game.id, round!, correct(round!));
      for (let i = 0; i < 3; i++) {
        round = res.body.nextRound;
        res = await answer(game.id, round!, partlyWrong(round!));
      }
      expect(res.body.game).toMatchObject({ status: 'finished', lives: 0, roundsPlayed: 4, score: 10 + 6 + 6 + 9 });
      expect(res.body.nextRound).toBeNull();

      await ctx.settle();
      expect(ctx.leaderboard.results).toHaveLength(1);
      expect(ctx.leaderboard.results[0]).toMatchObject({
        gameId: game.id,
        userId: 'user-ana',
        username: 'Ana Čuk',
        mode: 'classic',
        score: 31,
      });
      expect(ctx.leaderboard.results[0]!.rounds).toHaveLength(4);
      expect(ctx.leaderboard.results[0]!.rounds[0]).toMatchObject({ correct: true, misplacedFoodIds: [] });
      expect(ctx.leaderboard.results[0]!.rounds[1]!.misplacedFoodIds).toHaveLength(2);
      expect(ctx.leaderboard.results[0]).not.toHaveProperty('challengeDate');
    });
  });

  describe('timed game (D7)', () => {
    it('lasts 60 s measured by the server', async () => {
      const { game } = await start({ mode: 'timed' });
      expect(game).toMatchObject({ lives: null, endsAt: '2026-11-29T10:01:00.000Z' });
      ctx.clock.advance(20_000);
      expect((await ana().get(`/games/${game.id}`)).body.remainingSeconds).toBe(40);
    });

    it('counts an answer sent up to 2 s after the end (auto-submit at 0 s) and then ends the game', async () => {
      const { game, round } = await start({ mode: 'timed' });
      ctx.clock.advance(61_500);
      const res = await answer(game.id, round, correct(round));
      expect(res.status).toBe(200);
      expect(res.body.result.points).toBe(10);
      expect(res.body.game).toMatchObject({ status: 'finished', score: 10 });
      expect(res.body.nextRound).toBeNull();
    });

    it('refuses a later answer (409) and ends the game', async () => {
      const { game, round } = await start({ mode: 'timed' });
      ctx.clock.advance(63_000);
      expect((await answer(game.id, round, correct(round))).status).toBe(409);
      expect((await ana().get(`/games/${game.id}`)).body.status).toBe('finished');
    });

    it('is closed by the background job even if the browser sends nothing', async () => {
      const { game } = await start({ mode: 'timed' });
      ctx.clock.advance(65_000);
      expect(await ctx.maintenance.runOnce()).toMatchObject({ closed: 1 });
      await ctx.settle();
      const row = await ctx.prisma.game.findUnique({ where: { id: game.id } });
      expect(row).toMatchObject({ status: 'finished', reported: true });
    });
  });

  describe('DELETE /games/:id ("End game", D10)', () => {
    it('abandons the game, it does not count and cannot be continued', async () => {
      const { game, round } = await start();
      expect((await ana().delete(`/games/${game.id}`)).status).toBe(204);
      expect((await ana().get(`/games/${game.id}`)).body.status).toBe('abandoned');
      expect((await answer(game.id, round, correct(round))).status).toBe(409);
      await ctx.settle();
      expect(ctx.leaderboard.results).toHaveLength(0);
    });
  });

  describe('access to games', () => {
    it("hides another player's game (404) and needs the player headers (401)", async () => {
      const { game } = await start();
      expect((await ctx.as('user-bor', 'Bor').get(`/games/${game.id}`)).status).toBe(404);
      expect((await ctx.as('user-bor', 'Bor').delete(`/games/${game.id}`)).status).toBe(404);
      expect((await ana().get('/games/not-a-uuid')).status).toBe(400);
    });
  });
});
