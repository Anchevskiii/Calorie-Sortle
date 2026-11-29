export type GameMode = 'classic' | 'timed' | 'daily';

export type Difficulty = 'easy' | 'medium' | 'hard';

export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];

export const GAME_MODES: readonly GameMode[] = ['classic', 'timed', 'daily'];

/** The daily challenge always has one round per difficulty: easy, medium, hard (D8). */
export const DAILY_ROUNDS = DIFFICULTIES.length;

/** An answer sent up to 2 s after a timed game ended still counts (network delay, D7). */
export const TIMED_GRACE_MS = 2000;

/** Tunable game rules, stored in the database and editable by the admin (PUT /settings). */
export interface GameSettings {
  /** Number of foods shown in one round. */
  roundSize: number;
  /** Lives at the start of a classic game. */
  lives: number;
  /** Length of a timed game in seconds. */
  timedSeconds: number;
  /** Difficulty goes up one level after this many rounds. */
  difficultyStep: number;
  points: {
    /** Points for a round sorted completely correctly. */
    fullyCorrect: number;
    /** Points for each food in the right place when the round is only partly correct. */
    perCorrectPosition: number;
  };
  multipliers: Record<Difficulty, number>;
}

/** Defaults agreed for the first version (README, sections 2.3–2.5). */
export const DEFAULT_SETTINGS: GameSettings = {
  roundSize: 5,
  lives: 3,
  timedSeconds: 60,
  difficultyStep: 3,
  points: { fullyCorrect: 10, perCorrectPosition: 2 },
  multipliers: { easy: 1, medium: 1.5, hard: 2 },
};
