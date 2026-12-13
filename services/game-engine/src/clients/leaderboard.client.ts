import { Injectable } from '@nestjs/common';
import { correlationHeader } from '../common/logging.js';
import { AppConfig } from '../config.js';

/** Body of Leaderboard POST /results, as agreed in docs/api.md. */
export interface GameResultPayload {
  gameId: string;
  userId: string;
  username: string;
  mode: 'classic' | 'timed' | 'daily';
  score: number;
  playedAt: string;
  /** Only for the daily challenge, e.g. "2026-11-29". */
  challengeDate?: string;
  rounds: {
    criterion: string;
    correct: boolean;
    shownFoodIds: number[];
    misplacedFoodIds: number[];
  }[];
}

/**
 * - accepted: Leaderboard stored the result (201, or 200 for a repeated identical result);
 * - rejected: Leaderboard refused it for good (4xx, e.g. 409 different content), do not retry;
 * Network errors and 5xx answers throw, so the result is retried later (D12).
 */
export type SubmitOutcome = { status: 'accepted' } | { status: 'rejected'; reason: string };

/** What Game Engine needs from Leaderboard. Tests replace it with a fake. */
export abstract class LeaderboardClient {
  abstract submitResult(payload: GameResultPayload): Promise<SubmitOutcome>;
}

@Injectable()
export class HttpLeaderboardClient extends LeaderboardClient {
  constructor(private readonly config: AppConfig) {
    super();
  }

  async submitResult(payload: GameResultPayload): Promise<SubmitOutcome> {
    const res = await fetch(`${this.config.leaderboardUrl}/results`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...correlationHeader() },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) return { status: 'accepted' };
    if (res.status >= 400 && res.status < 500 && res.status !== 429) {
      return { status: 'rejected', reason: `HTTP ${res.status}: ${(await res.text()).slice(0, 300)}` };
    }
    throw new Error(`Leaderboard answered HTTP ${res.status}`);
  }
}
