import { DIFFICULTIES, type Difficulty } from './settings.js';

/**
 * Difficulty of a round in classic and timed games: it goes up one level
 * every `step` rounds and stays at the hardest level after that (D4).
 *
 * Example with step 3: rounds 1–3 easy, 4–6 medium, 7+ hard.
 */
export function difficultyForRound(roundNumber: number, step: number): Difficulty {
  if (!Number.isInteger(roundNumber) || roundNumber < 1) {
    throw new RangeError('roundNumber starts at 1');
  }
  if (!Number.isInteger(step) || step < 1) {
    throw new RangeError('step must be a positive integer');
  }

  const level = Math.min(Math.floor((roundNumber - 1) / step), DIFFICULTIES.length - 1);
  return DIFFICULTIES[level]!;
}

/** The daily challenge has one round per difficulty: easy, medium, hard. */
export function dailyDifficulty(roundNumber: number): Difficulty {
  const difficulty = DIFFICULTIES[roundNumber - 1];
  if (!difficulty) throw new RangeError(`The daily challenge has no round ${roundNumber}`);
  return difficulty;
}

/*
 * The same difficulty definition as in Food Catalog (README, section 2.4). Game Engine
 * needs it for daily challenges the admin sets by hand, where it picks no foods itself.
 */

/** Relative gap between two values, measured against the larger one (so 0 never divides). */
export function relativeGap(lower: number, higher: number): number {
  if (higher <= 0) return 0;
  return (higher - lower) / higher;
}

/** Smallest relative gap between neighbouring values after sorting them. */
export function minAdjacentGap(values: readonly number[]): number {
  if (values.length < 2) throw new RangeError('At least two values are needed to compare');
  const sorted = [...values].sort((a, b) => a - b);
  let min = Infinity;
  for (let i = 1; i < sorted.length; i++) min = Math.min(min, relativeGap(sorted[i - 1]!, sorted[i]!));
  return min;
}

/** Easy: smallest gap ≥ 40 %, medium: 15–40 %, hard: < 15 %. */
export function classifyDifficulty(gap: number): Difficulty {
  if (gap >= 0.4) return 'easy';
  if (gap >= 0.15) return 'medium';
  return 'hard';
}
