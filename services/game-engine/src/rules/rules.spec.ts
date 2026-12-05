import { describe, expect, it } from 'vitest';
import { classifyDifficulty, dailyDifficulty, difficultyForRound, minAdjacentGap } from './difficulty.js';
import { acceptsLateAnswer, isGameOver, isTimeUp, livesAfterRound, remainingSeconds, timedGameEndsAt } from './game-state.js';
import { correctOrder, isValidOrder } from './order.js';
import { scoreRound } from './scoring.js';
import { DEFAULT_SETTINGS } from './settings.js';
import { seededRandom, shuffle } from './random.js';

describe('correctOrder', () => {
  it('sorts food IDs from the smallest to the largest value', () => {
    const foods = [
      { id: 7, value: 52 },
      { id: 3, value: 0 },
      { id: 9, value: 884 },
      { id: 1, value: 165 },
    ];
    expect(correctOrder(foods)).toEqual([3, 7, 1, 9]);
  });
});

describe('isValidOrder', () => {
  const round = [3, 7, 1, 9];

  it('accepts the round foods in any order', () => {
    expect(isValidOrder([9, 1, 7, 3], round)).toBe(true);
  });

  it.each([
    ['a missing food', [9, 1, 7]],
    ['an extra food', [9, 1, 7, 3, 5]],
    ['a food from another round', [9, 1, 7, 5]],
    ['a repeated food', [9, 1, 7, 7]],
  ])('rejects %s', (_case, submitted) => {
    expect(isValidOrder(submitted, round)).toBe(false);
  });
});

describe('scoreRound (README 2.5)', () => {
  const correct = [1, 2, 3, 4];

  it('gives 10 points for a fully correct easy round', () => {
    const score = scoreRound([1, 2, 3, 4], correct, 'easy', DEFAULT_SETTINGS);
    expect(score).toEqual({ correctPositions: 4, fullyCorrect: true, misplacedFoodIds: [], points: 10 });
  });

  it('gives 20 points for a fully correct hard round', () => {
    expect(scoreRound([1, 2, 3, 4], correct, 'hard', DEFAULT_SETTINGS).points).toBe(20);
  });

  it('gives 2 points per food in the right place for a partly correct round', () => {
    // 1 and 4 are in place, 2 and 3 are swapped
    const score = scoreRound([1, 3, 2, 4], correct, 'easy', DEFAULT_SETTINGS);
    expect(score).toEqual({ correctPositions: 2, fullyCorrect: false, misplacedFoodIds: [3, 2], points: 4 });
  });

  it('applies the medium multiplier to partial points', () => {
    expect(scoreRound([1, 3, 2, 4], correct, 'medium', DEFAULT_SETTINGS).points).toBe(6);
  });

  it('gives 0 points when nothing is in place', () => {
    expect(scoreRound([4, 3, 2, 1], correct, 'hard', DEFAULT_SETTINGS).points).toBe(0);
  });
});

describe('difficultyForRound', () => {
  it.each([
    [1, 'easy'],
    [3, 'easy'],
    [4, 'medium'],
    [6, 'medium'],
    [7, 'hard'],
    [50, 'hard'],
  ] as const)('round %i is %s when the level goes up every 3 rounds', (round, expected) => {
    expect(difficultyForRound(round, 3)).toBe(expected);
  });

  it('rejects round numbers below 1', () => {
    expect(() => difficultyForRound(0, 3)).toThrow(RangeError);
  });
});

describe('lives and game over', () => {
  it('costs a life only in classic mode and only for a wrong round', () => {
    expect(livesAfterRound('classic', 3, false)).toBe(2);
    expect(livesAfterRound('classic', 3, true)).toBe(3);
    expect(livesAfterRound('timed', 3, false)).toBe(3);
    expect(livesAfterRound('classic', 0, false)).toBe(0);
  });

  it('ends a classic game when no lives are left', () => {
    const now = new Date();
    expect(isGameOver({ mode: 'classic', lives: 0, roundsPlayed: 5, endsAt: null }, now)).toBe(true);
    expect(isGameOver({ mode: 'classic', lives: 1, roundsPlayed: 5, endsAt: null }, now)).toBe(false);
  });

  it('ends a timed game exactly when the server time is up', () => {
    const startedAt = new Date('2026-11-29T12:00:00Z');
    const endsAt = timedGameEndsAt(startedAt, DEFAULT_SETTINGS);
    expect(endsAt.toISOString()).toBe('2026-11-29T12:01:00.000Z');

    expect(isTimeUp(endsAt, new Date('2026-11-29T12:00:59.999Z'))).toBe(false);
    expect(isTimeUp(endsAt, new Date('2026-11-29T12:01:00.000Z'))).toBe(true);
    expect(isGameOver({ mode: 'timed', lives: null, roundsPlayed: 2, endsAt }, new Date('2026-11-29T12:01:05Z'))).toBe(true);
  });

  it('ends the daily challenge after its three rounds', () => {
    const now = new Date();
    const daily = { mode: 'daily' as const, lives: null, endsAt: null };
    expect(isGameOver({ ...daily, roundsPlayed: 2 }, now)).toBe(false);
    expect(isGameOver({ ...daily, roundsPlayed: 3 }, now)).toBe(true);
  });
});

describe('dailyDifficulty', () => {
  it('goes easy, medium, hard', () => {
    expect([1, 2, 3].map(dailyDifficulty)).toEqual(['easy', 'medium', 'hard']);
  });

  it('has no fourth round', () => {
    expect(() => dailyDifficulty(4)).toThrow(RangeError);
  });
});

describe('timed game helpers', () => {
  const endsAt = new Date('2026-11-29T12:01:00Z');

  it('accepts an answer up to 2 s after the end (auto-submit at 0 s)', () => {
    expect(acceptsLateAnswer(endsAt, new Date('2026-11-29T12:01:02Z'))).toBe(true);
    expect(acceptsLateAnswer(endsAt, new Date('2026-11-29T12:01:02.001Z'))).toBe(false);
    expect(acceptsLateAnswer(null, new Date())).toBe(true);
  });

  it('counts the remaining seconds, never below 0', () => {
    expect(remainingSeconds(endsAt, new Date('2026-11-29T12:00:30.200Z'))).toBe(30);
    expect(remainingSeconds(endsAt, new Date('2026-11-29T12:02:00Z'))).toBe(0);
    expect(remainingSeconds(null, new Date())).toBeNull();
  });
});

describe('classifyDifficulty (same rule as Food Catalog)', () => {
  it('uses the smallest gap between sorted neighbours', () => {
    expect(classifyDifficulty(minAdjacentGap([1, 5, 12, 25, 60]))).toBe('easy');
    expect(classifyDifficulty(minAdjacentGap([0.3, 3.4, 13, 25, 31]))).toBe('medium');
    expect(classifyDifficulty(minAdjacentGap([9, 20, 21, 25, 31]))).toBe('hard');
  });
});

describe('seededRandom', () => {
  it('gives the same sequence for the same seed (daily challenge)', () => {
    const a = shuffle([1, 2, 3, 4, 5], seededRandom('2026-11-29'));
    const b = shuffle([1, 2, 3, 4, 5], seededRandom('2026-11-29'));
    expect(a).toEqual(b);
    expect([...a].sort()).toEqual([1, 2, 3, 4, 5]);
  });
});
