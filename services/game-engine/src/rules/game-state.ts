import { DAILY_ROUNDS, TIMED_GRACE_MS, type GameMode, type GameSettings } from './settings.js';

export interface GameProgress {
  mode: GameMode;
  lives: number | null;
  roundsPlayed: number;
  /** End time of a timed game, measured by the server. Null in other modes. */
  endsAt: Date | null;
}

/** Only the classic mode has lives: a round that is not fully correct costs one (D27). */
export function livesAfterRound(mode: GameMode, lives: number | null, fullyCorrect: boolean): number | null {
  if (mode !== 'classic' || lives === null || fullyCorrect) return lives;
  return Math.max(lives - 1, 0);
}

/** End time of a timed game. The server decides it, so the browser cannot extend the game. */
export function timedGameEndsAt(startedAt: Date, settings: Pick<GameSettings, 'timedSeconds'>): Date {
  return new Date(startedAt.getTime() + settings.timedSeconds * 1000);
}

export function isTimeUp(endsAt: Date | null, now: Date): boolean {
  return endsAt !== null && now.getTime() >= endsAt.getTime();
}

/** An answer still counts when it arrives within the grace period after the end (auto-submit at 0 s). */
export function acceptsLateAnswer(endsAt: Date | null, now: Date): boolean {
  return endsAt === null || now.getTime() <= endsAt.getTime() + TIMED_GRACE_MS;
}

/**
 * When a game is over:
 * - classic: no lives left,
 * - timed: time is up,
 * - daily: all three daily rounds are played.
 */
export function isGameOver(progress: GameProgress, now: Date): boolean {
  switch (progress.mode) {
    case 'classic':
      return (progress.lives ?? 0) <= 0;
    case 'timed':
      return isTimeUp(progress.endsAt, now);
    case 'daily':
      return progress.roundsPlayed >= DAILY_ROUNDS;
  }
}

/** Seconds left in a timed game (never negative), null for other modes. */
export function remainingSeconds(endsAt: Date | null, now: Date): number | null {
  if (endsAt === null) return null;
  return Math.max(0, Math.ceil((endsAt.getTime() - now.getTime()) / 1000));
}
