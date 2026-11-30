import { describe, expect, it } from 'vitest';
import {
  classifyDifficulty,
  DIFFICULTIES,
  minAdjacentGap,
  NotEnoughFoodsError,
  relativeGap,
  sampleFoods,
  type SampleCandidate,
} from './sampling.js';

/** Small seeded random generator (mulberry32) so every test run picks the same foods. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const toCandidates = (values: number[]): SampleCandidate[] => values.map((value, i) => ({ id: i + 1, value }));

// Calorie-like values (kcal / 100 g), including a zero (e.g. water).
const CALORIES = toCandidates([
  0, 15, 16, 23, 30, 32, 41, 47, 52, 57, 60, 77, 86, 89, 97, 105, 116, 130, 143, 155, 165, 196, 208, 250, 265, 290,
  354, 389, 402, 450, 520, 546, 579, 654, 717, 884,
]);

describe('relativeGap', () => {
  it('measures the gap against the larger value', () => {
    expect(relativeGap(50, 100)).toBe(0.5);
  });

  it('handles zero values without dividing by zero', () => {
    expect(relativeGap(0, 10)).toBe(1);
    expect(relativeGap(0, 0)).toBe(0);
  });
});

describe('minAdjacentGap', () => {
  it('sorts the values before comparing neighbours', () => {
    // sorted: 10, 50, 100 -> gaps 0.8 and 0.5
    expect(minAdjacentGap([100, 10, 50])).toBe(0.5);
  });

  it('returns 0 when two values are equal', () => {
    expect(minAdjacentGap([5, 20, 5])).toBe(0);
  });
});

describe('classifyDifficulty', () => {
  it.each([
    [0.4, 'easy'],
    [0.3999, 'medium'],
    [0.15, 'medium'],
    [0.1499, 'hard'],
  ] as const)('gap %s is %s', (gap, expected) => {
    expect(classifyDifficulty(gap)).toBe(expected);
  });
});

describe('sampleFoods', () => {
  it.each(DIFFICULTIES)('picks a valid %s round of five foods', (difficulty) => {
    for (let seed = 1; seed <= 25; seed++) {
      const result = sampleFoods(CALORIES, 5, difficulty, { random: seeded(seed) });

      expect(result.exactMatch).toBe(true);
      expect(result.difficulty).toBe(difficulty);
      expect(result.foods).toHaveLength(5);
      expect(new Set(result.foods.map((f) => f.id)).size).toBe(5);
      expect(new Set(result.foods.map((f) => f.value)).size).toBe(5);
      expect(classifyDifficulty(minAdjacentGap(result.foods.map((f) => f.value)))).toBe(difficulty);
    }
  });

  it('never puts two foods with the same value in one round', () => {
    const withDuplicates = toCandidates([10, 10, 10, 20, 20, 40, 80, 160]);
    for (let seed = 1; seed <= 25; seed++) {
      const { foods } = sampleFoods(withDuplicates, 4, 'easy', { random: seeded(seed) });
      expect(new Set(foods.map((f) => f.value)).size).toBe(4);
    }
  });

  it('falls back to the closest difficulty when the requested one is impossible', () => {
    // All values within a few percent of each other: an easy round cannot exist.
    const close = toCandidates([100, 102, 104, 106, 108, 110, 112]);
    const result = sampleFoods(close, 5, 'easy', { random: seeded(7) });

    expect(result.exactMatch).toBe(false);
    expect(result.difficulty).toBe('hard');
    expect(result.foods).toHaveLength(5);
  });

  it('gives the same result for the same seed', () => {
    const a = sampleFoods(CALORIES, 5, 'medium', { random: seeded(42) });
    const b = sampleFoods(CALORIES, 5, 'medium', { random: seeded(42) });
    expect(a).toEqual(b);
  });

  it('does not change the candidate list it receives', () => {
    const before = CALORIES.map((c) => c.id);
    sampleFoods(CALORIES, 5, 'hard', { random: seeded(3) });
    expect(CALORIES.map((c) => c.id)).toEqual(before);
  });

  it('throws when there are not enough different values', () => {
    expect(() => sampleFoods(toCandidates([1, 1, 2, 3]), 4, 'easy')).toThrow(NotEnoughFoodsError);
  });

  it('rejects rounds with fewer than two foods', () => {
    expect(() => sampleFoods(CALORIES, 1, 'easy')).toThrow(RangeError);
  });
});
