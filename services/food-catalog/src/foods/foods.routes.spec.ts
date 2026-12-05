import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, testDatabaseUrl, type TestContext } from '../test/test-app.js';
import { classifyDifficulty, minAdjacentGap } from './sampling.js';

describe.skipIf(!testDatabaseUrl)('foods API (test database)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });
  beforeEach(async () => ctx.reset());
  afterAll(async () => ctx?.close());

  const manualFood = {
    nameSl: 'Domači štruklji',
    categoryKey: 'dishes',
    calories: 251.26,
    protein: 9.04,
    fat: 11,
    sugar: 4.5,
    fiber: 1.2,
    emoji: '🥟',
  };

  describe('GET /foods', () => {
    it('returns one page and the total count', async () => {
      const res = await ctx.app.inject({ method: 'GET', url: '/foods?page=2&pageSize=10' });
      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body).toMatchObject({ page: 2, pageSize: 10, total: 150 });
      expect(body.items).toHaveLength(10);
      expect(body.items[0].category).toHaveProperty('key');
    });

    it('searches Slovenian and USDA names, filters by category and IDs', async () => {
      const search = (await ctx.app.inject({ method: 'GET', url: '/foods?q=jabol' })).json();
      expect(search.items.map((f: { nameSl: string }) => f.nameSl)).toContain('Jabolko');

      const fruit = (await ctx.app.inject({ method: 'GET', url: '/foods?category=fruit&pageSize=100' })).json();
      expect(fruit.total).toBe(20);
      expect(fruit.items.every((f: { category: { key: string } }) => f.category.key === 'fruit')).toBe(true);

      const byIds = (await ctx.app.inject({ method: 'GET', url: '/foods?ids=1,2,3' })).json();
      expect(byIds.items.map((f: { id: number }) => f.id)).toEqual([1, 2, 3]);
    });

    it('rejects an invalid page size (400)', async () => {
      const res = await ctx.app.inject({ method: 'GET', url: '/foods?pageSize=500' });
      expect(res.statusCode).toBe(400);
    });
  });

  describe('GET /foods/:id', () => {
    it('returns a food with all values', async () => {
      const res = await ctx.app.inject({ method: 'GET', url: '/foods/1' });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({ id: 1, nameSl: 'Jabolko', source: 'usda', isActive: true, category: { key: 'fruit' } });
    });

    it('answers 404 for an unknown food and 400 for a non-numeric ID', async () => {
      expect((await ctx.app.inject({ method: 'GET', url: '/foods/9999' })).statusCode).toBe(404);
      expect((await ctx.app.inject({ method: 'GET', url: '/foods/abc' })).statusCode).toBe(400);
    });
  });

  describe('POST /foods', () => {
    it('adds a manual food with values rounded to one decimal (201)', async () => {
      const res = await ctx.app.inject({ method: 'POST', url: '/foods', payload: manualFood });
      expect(res.statusCode).toBe(201);
      expect(res.json()).toMatchObject({
        nameSl: 'Domači štruklji',
        name: 'Domači štruklji',
        source: 'manual',
        fdcId: null,
        calories: 251.3,
        protein: 9,
        category: { key: 'dishes' },
        isActive: true,
      });
    });

    it('rejects a food whose Slovenian name already exists, ignoring letter case (409, D32)', async () => {
      const res = await ctx.app.inject({ method: 'POST', url: '/foods', payload: { ...manualFood, nameSl: 'JABOLKO' } });
      expect(res.statusCode).toBe(409);
      expect(res.json().message).toContain('"Jabolko" already exists (food 1)');
    });

    it('rejects an unknown category, negative values and impossible compositions (400)', async () => {
      const unknown = await ctx.app.inject({ method: 'POST', url: '/foods', payload: { ...manualFood, categoryKey: 'nope' } });
      expect(unknown.statusCode).toBe(400);

      const negative = await ctx.app.inject({ method: 'POST', url: '/foods', payload: { ...manualFood, fat: -1 } });
      expect(negative.statusCode).toBe(400);

      const tooMuch = await ctx.app.inject({
        method: 'POST',
        url: '/foods',
        payload: { ...manualFood, protein: 60, fat: 50 },
      });
      expect(tooMuch.statusCode).toBe(400);
      expect(tooMuch.json().message).toContain('cannot be more than 100 g');
    });
  });

  describe('PUT /foods/:id', () => {
    it('replaces the editable fields and can hide a food', async () => {
      const res = await ctx.app.inject({
        method: 'PUT',
        url: '/foods/1',
        payload: { ...manualFood, nameSl: 'Jabolko z lupino', categoryKey: 'fruit', isActive: false },
      });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({
        id: 1,
        nameSl: 'Jabolko z lupino',
        name: 'Apples, raw, with skin (Includes foods for USDA\'s Food Distribution Program)',
        source: 'usda',
        isActive: false,
      });
    });

    it('refuses to rename a food to the name of another food (409), keeping its own name is fine', async () => {
      const taken = await ctx.app.inject({ method: 'PUT', url: '/foods/1', payload: { ...manualFood, nameSl: 'Banana' } });
      expect(taken.statusCode).toBe(409);

      const same = await ctx.app.inject({ method: 'PUT', url: '/foods/1', payload: { ...manualFood, nameSl: 'Jabolko' } });
      expect(same.statusCode).toBe(200);
    });

    it('answers 404 for an unknown food', async () => {
      const res = await ctx.app.inject({ method: 'PUT', url: '/foods/9999', payload: manualFood });
      expect(res.statusCode).toBe(404);
    });
  });

  describe('DELETE /foods/:id', () => {
    it('deletes a food (204), after that it is gone (404)', async () => {
      expect((await ctx.app.inject({ method: 'DELETE', url: '/foods/1' })).statusCode).toBe(204);
      expect((await ctx.app.inject({ method: 'GET', url: '/foods/1' })).statusCode).toBe(404);
      expect((await ctx.app.inject({ method: 'DELETE', url: '/foods/1' })).statusCode).toBe(404);
    });
  });

  describe('GET /foods/sample', () => {
    it('picks five active foods with different values that match the difficulty', async () => {
      for (const difficulty of ['easy', 'medium', 'hard']) {
        const res = await ctx.app.inject({ method: 'GET', url: `/foods/sample?criterion=protein&difficulty=${difficulty}` });
        expect(res.statusCode).toBe(200);
        const body = res.json();
        expect(body).toMatchObject({ criterion: 'protein', requestedDifficulty: difficulty, difficulty, exactMatch: true });
        expect(body.foods).toHaveLength(5);

        const values = body.foods.map((f: { value: number }) => f.value);
        expect(new Set(values).size).toBe(5);
        expect(classifyDifficulty(minAdjacentGap(values))).toBe(difficulty);
        expect(body.foods[0]).toHaveProperty('emoji');
      }
    });

    it('never returns excluded or hidden foods', async () => {
      await ctx.prisma.food.updateMany({ where: { id: { gt: 20 } }, data: { isActive: false } });
      const res = await ctx.app.inject({ method: 'GET', url: '/foods/sample?criterion=calories&difficulty=easy&excludeIds=1,2,3' });
      expect(res.statusCode).toBe(200);
      for (const food of res.json().foods) {
        expect(food.id).toBeGreaterThan(3);
        expect(food.id).toBeLessThanOrEqual(20);
      }
    });

    it('answers 422 when there are not enough active foods', async () => {
      await ctx.prisma.food.updateMany({ where: { id: { gt: 3 } }, data: { isActive: false } });
      const res = await ctx.app.inject({ method: 'GET', url: '/foods/sample?criterion=fat&difficulty=easy' });
      expect(res.statusCode).toBe(422);
    });

    it('rejects an unknown criterion (400)', async () => {
      const res = await ctx.app.inject({ method: 'GET', url: '/foods/sample?criterion=water&difficulty=easy' });
      expect(res.statusCode).toBe(400);
    });
  });

  it('GET /health reports ok when the database is reachable', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok', database: 'ok' });
  });
});
