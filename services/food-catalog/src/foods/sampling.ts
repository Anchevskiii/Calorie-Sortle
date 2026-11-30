/**
 * Picks foods for one game round so that the round matches a requested difficulty.
 *
 * Difficulty is defined by the smallest relative gap between neighbouring values
 * once the foods are sorted (README, section 2.4): the closer two values are,
 * the harder it is for the player to put them in the right order.
 *
 * This file has no database or HTTP code on purpose, so it is easy to test.
 */

export type Difficulty = 'easy' | 'medium' | 'hard';

export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];

export interface SampleCandidate {
  id: number;
  /** Value of the chosen criterion per 100 g. Never negative. */
  value: number;
}

export interface DifficultyThresholds {
  /** Smallest gap (inclusive) for an easy round, e.g. 0.4 = 40 %. */
  easyMinGap: number;
  /** Smallest gap (inclusive) for a medium round. Anything below is hard. */
  mediumMinGap: number;
}

export const DEFAULT_THRESHOLDS: DifficultyThresholds = { easyMinGap: 0.4, mediumMinGap: 0.15 };

export interface SampleOptions {
  thresholds?: DifficultyThresholds;
  /** Random number generator returning [0, 1). Injected so tests are repeatable. */
  random?: () => number;
  /** How many random picks to try before settling for the closest difficulty. */
  maxAttempts?: number;
}

export interface SampleResult {
  /** Picked foods in random order (not sorted, so the order gives nothing away). */
  foods: SampleCandidate[];
  /** Difficulty the picked foods actually have. */
  difficulty: Difficulty;
  /** Smallest relative gap between neighbouring values. */
  minGap: number;
  /** False when the requested difficulty could not be met and the closest one was used. */
  exactMatch: boolean;
}

export class NotEnoughFoodsError extends Error {
  constructor(needed: number, available: number) {
    super(`Need ${needed} foods with different values, but only ${available} are available`);
    this.name = 'NotEnoughFoodsError';
  }
}

/**
 * Relative gap between two values, measured against the larger one.
 * Dividing by the larger value means a zero (e.g. 0 g of sugar) never divides by zero.
 */
export function relativeGap(lower: number, higher: number): number {
  if (higher <= 0) return 0;
  return (higher - lower) / higher;
}

/** Smallest relative gap between neighbouring values after sorting them. */
export function minAdjacentGap(values: readonly number[]): number {
  if (values.length < 2) throw new RangeError('At least two values are needed to compare');

  const sorted = [...values].sort((a, b) => a - b);
  let min = Infinity;
  for (let i = 1; i < sorted.length; i++) {
    min = Math.min(min, relativeGap(sorted[i - 1]!, sorted[i]!));
  }
  return min;
}

export function classifyDifficulty(gap: number, thresholds: DifficultyThresholds = DEFAULT_THRESHOLDS): Difficulty {
  if (gap >= thresholds.easyMinGap) return 'easy';
  if (gap >= thresholds.mediumMinGap) return 'medium';
  return 'hard';
}

/**
 * Randomly picks `count` foods whose difficulty matches `difficulty`.
 *
 * Two foods with the same value are never picked together, otherwise the
 * correct order would not be unique. If no pick matches within `maxAttempts`,
 * the pick with the closest difficulty is returned and `exactMatch` is false.
 */
export function sampleFoods(
  candidates: readonly SampleCandidate[],
  count: number,
  difficulty: Difficulty,
  options: SampleOptions = {},
): SampleResult {
  const { thresholds = DEFAULT_THRESHOLDS, random = Math.random, maxAttempts = 200 } = options;

  if (!Number.isInteger(count) || count < 2) {
    throw new RangeError('count must be an integer of at least 2');
  }
  const distinctValues = new Set(candidates.map((c) => c.value)).size;
  if (distinctValues < count) {
    throw new NotEnoughFoodsError(count, distinctValues);
  }

  const pool = [...candidates];
  let best: (SampleResult & { distance: number }) | undefined;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const foods = pickRandom(pool, count, random);
    const minGap = minAdjacentGap(foods.map((f) => f.value));
    if (minGap === 0) continue; // two equal values: order would not be unique

    const actual = classifyDifficulty(minGap, thresholds);
    if (actual === difficulty) {
      return { foods, difficulty: actual, minGap, exactMatch: true };
    }

    const distance = Math.abs(DIFFICULTIES.indexOf(actual) - DIFFICULTIES.indexOf(difficulty));
    if (!best || distance < best.distance) {
      best = { foods, difficulty: actual, minGap, exactMatch: false, distance };
    }
  }

  if (best) {
    const { distance: _distance, ...result } = best;
    return result;
  }

  // Every random pick contained equal values (many duplicates in the data),
  // so build a pick from foods with different values only.
  const foods = pickDistinctValues(pool, count, random);
  const minGap = minAdjacentGap(foods.map((f) => f.value));
  return { foods, difficulty: classifyDifficulty(minGap, thresholds), minGap, exactMatch: false };
}

/** Picks `count` random items using a partial Fisher–Yates shuffle (reorders `pool` in place). */
function pickRandom<T>(pool: T[], count: number, random: () => number): T[] {
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, count);
}

function pickDistinctValues(pool: SampleCandidate[], count: number, random: () => number): SampleCandidate[] {
  const shuffled = pickRandom(pool, pool.length, random);
  const seen = new Set<number>();
  const picked: SampleCandidate[] = [];
  for (const food of shuffled) {
    if (seen.has(food.value)) continue;
    seen.add(food.value);
    picked.push(food);
    if (picked.length === count) break;
  }
  return picked;
}
