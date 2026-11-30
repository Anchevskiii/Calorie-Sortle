import type { Difficulty, GameSettings } from './settings.js';

export interface RoundScore {
  /** How many foods are in the right place. */
  correctPositions: number;
  /** True when the whole round is sorted correctly. */
  fullyCorrect: boolean;
  /** IDs of foods that are not in their correct place (sent to Leaderboard as `misplacedFoodIds`). */
  misplacedFoodIds: number[];
  points: number;
}

/**
 * Scores one round (README, section 2.5):
 * - fully correct: `fullyCorrect` points,
 * - partly correct: `perCorrectPosition` points for each food in the right place,
 * - then multiplied by the difficulty multiplier.
 *
 * `submitted` must already be checked with `isValidOrder`.
 */
export function scoreRound(
  submitted: readonly number[],
  correct: readonly number[],
  difficulty: Difficulty,
  settings: Pick<GameSettings, 'points' | 'multipliers'>,
): RoundScore {
  const misplacedFoodIds = submitted.filter((id, i) => id !== correct[i]);
  const correctPositions = submitted.length - misplacedFoodIds.length;
  const fullyCorrect = misplacedFoodIds.length === 0;

  const basePoints = fullyCorrect
    ? settings.points.fullyCorrect
    : settings.points.perCorrectPosition * correctPositions;

  return {
    correctPositions,
    fullyCorrect,
    misplacedFoodIds,
    points: Math.round(basePoints * settings.multipliers[difficulty]),
  };
}
