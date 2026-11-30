import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, testDatabaseUrl, type TestContext } from '../test/test-app.js';

describe.skipIf(!testDatabaseUrl)('USDA search and import (test database, fake USDA)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });
  beforeEach(async () => ctx.reset());
  afterAll(async () => ctx?.close());

  const papaya = { fdcId: 999001, nameSl: 'Papaja', categoryKey: 'fruit', emoji: '🥭' };

  it('the seed already has mango, so it shows as "in the catalog" (real duplicate check)', async () => {
    const mango = await ctx.prisma.food.findFirst({ where: { nameSl: 'Mango' } });
    expect(mango?.fdcId).toBeTruthy();
  });

  describe('GET /usda/search', () => {
    it('lists results with values and marks which ones can be imported', async () => {
      const res = await ctx.app.inject({ method: 'GET', url: '/usda/search?q=papaya' });
      expect(res.statusCode).toBe(200);
      const [raw, nectar] = res.json().items;

      expect(raw).toMatchObject({
        fdcId: 999001,
        values: { calories: 43, protein: 0.5, fat: 0.3, sugar: 7.8, fiber: 1.7 },
        missing: [],
        importable: true,
        catalogFood: null,
      });
      expect(nectar).toMatchObject({ fdcId: 999002, missing: ['fiber'], importable: false });
      expect(nectar.values.fiber).toBeNull();
    });

    it('marks foods that are already in the catalog (D32)', async () => {
      const [apple] = (await ctx.app.inject({ method: 'GET', url: '/usda/search?q=apple' })).json().items;
      expect(apple).toMatchObject({ fdcId: 171688, importable: false, catalogFood: { id: 1, nameSl: 'Jabolko' } });
    });

    it('answers 503 when USDA is not available', async () => {
      ctx.usda.available = false;
      const res = await ctx.app.inject({ method: 'GET', url: '/usda/search?q=papaya' });
      expect(res.statusCode).toBe(503);
    });

    it('needs at least two characters to search (400)', async () => {
      expect((await ctx.app.inject({ method: 'GET', url: '/usda/search?q=a' })).statusCode).toBe(400);
    });
  });

  describe('POST /foods/import', () => {
    it('adds the picked USDA food with USDA values, active right away (201)', async () => {
      const res = await ctx.app.inject({ method: 'POST', url: '/foods/import', payload: papaya });
      expect(res.statusCode).toBe(201);
      expect(res.json()).toMatchObject({
        fdcId: 999001,
        name: 'Papayas, raw',
        nameSl: 'Papaja',
        source: 'usda',
        usdaDataType: 'SR Legacy',
        isActive: true,
        calories: 43,
        sugar: 7.8,
        category: { key: 'fruit' },
      });
    });

    it('refuses a USDA food that is already in the catalog (409)', async () => {
      const res = await ctx.app.inject({ method: 'POST', url: '/foods/import', payload: { ...papaya, fdcId: 171688 } });
      expect(res.statusCode).toBe(409);
      expect(res.json().message).toContain('already in the catalog as "Jabolko"');
    });

    it('refuses a Slovenian name that is already used (409)', async () => {
      const res = await ctx.app.inject({ method: 'POST', url: '/foods/import', payload: { ...papaya, nameSl: 'banana' } });
      expect(res.statusCode).toBe(409);
    });

    it('refuses a USDA food with missing values (422) and an unknown USDA ID (404)', async () => {
      const missing = await ctx.app.inject({ method: 'POST', url: '/foods/import', payload: { ...papaya, fdcId: 999002 } });
      expect(missing.statusCode).toBe(422);
      expect(missing.json().message).toContain('fiber');

      const unknown = await ctx.app.inject({ method: 'POST', url: '/foods/import', payload: { ...papaya, fdcId: 1 } });
      expect(unknown.statusCode).toBe(404);
    });

    it('answers 503 when USDA is not available', async () => {
      ctx.usda.available = false;
      const res = await ctx.app.inject({ method: 'POST', url: '/foods/import', payload: papaya });
      expect(res.statusCode).toBe(503);
    });
  });
});
