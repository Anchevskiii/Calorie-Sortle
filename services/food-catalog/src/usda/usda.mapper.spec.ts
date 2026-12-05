import { describe, expect, it } from 'vitest';
import { completeValues, mapNutrients } from './usda.mapper.js';

describe('mapNutrients', () => {
  it('reads the details format (nutrient.id / amount) and rounds to one decimal', () => {
    const mapped = mapNutrients([
      { nutrient: { id: 1008 }, amount: 52 },
      { nutrient: { id: 1003 }, amount: 0.26 },
      { nutrient: { id: 1004 }, amount: 0.17 },
      { nutrient: { id: 2000 }, amount: 10.39 },
      { nutrient: { id: 1079 }, amount: 2.4 },
    ]);
    expect(mapped).toEqual({ values: { calories: 52, protein: 0.3, fat: 0.2, sugar: 10.4, fiber: 2.4 }, missing: [] });
  });

  it('reads the search format (nutrientId / value)', () => {
    const mapped = mapNutrients([
      { nutrientId: 1008, value: 43 },
      { nutrientId: 1003, value: 0.46 },
      { nutrientId: 1004, value: 0 },
      { nutrientId: 2000, value: 0 },
      { nutrientId: 1079, value: 0 },
    ]);
    expect(completeValues(mapped)).toEqual({ calories: 43, protein: 0.5, fat: 0, sugar: 0, fiber: 0 });
  });

  it('falls back to energy 2047 / 2048 and sugar 1063 (Foundation foods)', () => {
    const mapped = mapNutrients([
      { nutrientId: 2047, value: 78.47 },
      { nutrientId: 2048, value: 70.64 },
      { nutrientId: 1063, value: 11.1 },
    ]);
    expect(mapped.values.calories).toBe(78.5);
    expect(mapped.values.sugar).toBe(11.1);
  });

  it('keeps an explicit 0 but reports missing nutrients instead of inventing zeros (D31)', () => {
    const mapped = mapNutrients([
      { nutrientId: 1008, value: 120 },
      { nutrientId: 1003, value: 0 },
      { nutrientId: 1004, value: 2 },
    ]);
    expect(mapped.values.protein).toBe(0);
    expect(mapped.values.sugar).toBeNull();
    expect(mapped.missing).toEqual(['sugar', 'fiber']);
    expect(completeValues(mapped)).toBeUndefined();
  });
});
