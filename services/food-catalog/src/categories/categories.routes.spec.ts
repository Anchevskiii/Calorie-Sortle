import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, testDatabaseUrl, type TestContext } from '../test/test-app.js';

describe.skipIf(!testDatabaseUrl)('categories API (test database)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });
  beforeEach(async () => ctx.reset());
  afterAll(async () => ctx?.close());

  const newCategory = { key: 'frozen-foods', nameSl: 'Zamrznjena hrana', emoji: '🧊' };

  it('GET /categories lists the 12 seed categories with food counts', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/categories' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toHaveLength(12);
    expect(body[0]).toMatchObject({ id: 1, key: 'fruit', nameSl: 'Sadje', emoji: '🍎' });
    expect(body.reduce((sum: number, c: { foodCount: number }) => sum + c.foodCount, 0)).toBe(150);
  });

  it('POST /categories creates a category (201) and rejects a duplicate key (409)', async () => {
    const created = await ctx.app.inject({ method: 'POST', url: '/categories', payload: newCategory });
    expect(created.statusCode).toBe(201);
    expect(created.json()).toMatchObject({ ...newCategory, foodCount: 0 });
    expect(created.json().id).toBeGreaterThan(12);

    const duplicate = await ctx.app.inject({ method: 'POST', url: '/categories', payload: newCategory });
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json()).toMatchObject({ statusCode: 409, error: 'Conflict' });
  });

  it('POST /categories validates the body (400)', async () => {
    const res = await ctx.app.inject({ method: 'POST', url: '/categories', payload: { ...newCategory, key: 'Not A Key' } });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ statusCode: 400, error: 'Bad Request' });
  });

  it('PUT /categories/:id replaces a category, 404 for an unknown one, 409 for a taken key', async () => {
    const updated = await ctx.app.inject({
      method: 'PUT',
      url: '/categories/1',
      payload: { key: 'fruit', nameSl: 'Sveže sadje', emoji: '🍏' },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json()).toMatchObject({ id: 1, nameSl: 'Sveže sadje', emoji: '🍏', foodCount: 20 });

    const missing = await ctx.app.inject({ method: 'PUT', url: '/categories/999', payload: newCategory });
    expect(missing.statusCode).toBe(404);

    const taken = await ctx.app.inject({ method: 'PUT', url: '/categories/1', payload: { ...newCategory, key: 'vegetables' } });
    expect(taken.statusCode).toBe(409);
  });

  it('DELETE /categories/:id refuses a category with foods (409) and deletes an empty one (204)', async () => {
    const withFoods = await ctx.app.inject({ method: 'DELETE', url: '/categories/1' });
    expect(withFoods.statusCode).toBe(409);

    const { id } = (await ctx.app.inject({ method: 'POST', url: '/categories', payload: newCategory })).json();
    const deleted = await ctx.app.inject({ method: 'DELETE', url: `/categories/${id}` });
    expect(deleted.statusCode).toBe(204);

    const again = await ctx.app.inject({ method: 'DELETE', url: `/categories/${id}` });
    expect(again.statusCode).toBe(404);
  });
});
