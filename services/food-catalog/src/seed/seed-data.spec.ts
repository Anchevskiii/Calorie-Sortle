import { describe, expect, it } from 'vitest';
import { CRITERION_KEYS } from '../criteria/criteria.js';
import { loadSeedData } from './seed-data.js';

const { categories, foods } = loadSeedData();

describe('seed data', () => {
  it('has unique category IDs and keys', () => {
    expect(new Set(categories.map((c) => c.id)).size).toBe(categories.length);
    expect(new Set(categories.map((c) => c.key)).size).toBe(categories.length);
  });

  it('has about 150 foods with unique IDs and USDA IDs', () => {
    expect(foods.length).toBeGreaterThanOrEqual(140);
    expect(new Set(foods.map((f) => f.id)).size).toBe(foods.length);
    expect(new Set(foods.map((f) => f.fdcId)).size).toBe(foods.length);
  });

  it('has no two foods with the same Slovenian name (D32)', () => {
    const names = foods.map((f) => f.nameSl.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });

  it('puts every food in a known category with a Slovenian name and emoji', () => {
    const keys = new Set(categories.map((c) => c.key));
    for (const food of foods) {
      expect(keys.has(food.category), food.nameSl).toBe(true);
      expect(food.nameSl.trim()).not.toBe('');
      expect(food.emoji.trim()).not.toBe('');
    }
  });

  it('has all five values for every food, not negative and rounded to one decimal', () => {
    for (const food of foods) {
      for (const key of CRITERION_KEYS) {
        const value = food[key];
        expect(typeof value, `${food.nameSl}.${key}`).toBe('number');
        expect(value).toBeGreaterThanOrEqual(0);
        expect(Math.round(value * 10) / 10).toBe(value);
      }
    }
  });

  it('has enough different values per criterion for rounds of five foods', () => {
    for (const key of CRITERION_KEYS) {
      expect(new Set(foods.map((f) => f[key])).size, key).toBeGreaterThan(50);
    }
  });
});
