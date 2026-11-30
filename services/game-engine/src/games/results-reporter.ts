import { Injectable, Logger } from '@nestjs/common';
import { LeaderboardClient, type GameResultPayload } from '../clients/leaderboard.client.js';
import { dateToDay } from '../common/dates.js';
import { GamesRepository, type GameRow, type RoundRow } from './games.repository.js';

/** Builds the Leaderboard payload agreed in docs/api.md from a finished game. */
export function buildResultPayload(game: GameRow, rounds: RoundRow[]): GameResultPayload {
  return {
    gameId: game.id,
    userId: game.userId,
    username: game.username,
    mode: game.mode,
    score: game.score,
    playedAt: (game.finishedAt ?? game.startedAt).toISOString(),
    ...(game.dailyDate && { challengeDate: dateToDay(game.dailyDate) }),
    // Only answered rounds: a round that was still open when the time ran out did not count.
    rounds: rounds
      .filter((r) => r.answeredAt !== null)
      .map((r) => ({
        criterion: r.criterion,
        correct: r.correctPositions === r.correctOrder.length,
        shownFoodIds: r.foods.map((f) => f.id),
        misplacedFoodIds: r.submittedOrder.filter((id, i) => id !== r.correctOrder[i]),
      })),
  };
}

/**
 * Sends results of finished games to Leaderboard (D12). Sending is asynchronous: the player gets
 * the end of the game right away; if Leaderboard is not reachable, the game stays `reported=false`
 * and GameMaintenance tries again later. Leaderboard accepts a repeated identical result (same gameId).
 */
@Injectable()
export class ResultsReporter {
  private readonly logger = new Logger(ResultsReporter.name);

  constructor(
    private readonly games: GamesRepository,
    private readonly leaderboard: LeaderboardClient,
  ) {}

  /** Starts sending without waiting for it (used right after a game ends). */
  reportInBackground(gameId: string): void {
    void this.report(gameId).catch((err) => this.logger.warn(`Reporting game ${gameId} failed: ${(err as Error).message}`));
  }

  /** Returns true when Leaderboard accepted the result. */
  async report(gameId: string): Promise<boolean> {
    const game = await this.games.findById(gameId);
    if (!game || game.status !== 'finished' || game.reported || game.reportError) return game?.reported ?? false;

    const payload = buildResultPayload(game, await this.games.findRounds(gameId));
    try {
      const outcome = await this.leaderboard.submitResult(payload);
      if (outcome.status === 'accepted') {
        await this.games.markReported(gameId);
        return true;
      }
      if (outcome.status === 'rejected') {
        this.logger.error(`Leaderboard refused game ${gameId}: ${outcome.reason}`);
        await this.games.markReportFailed(gameId, outcome.reason);
      }
      return false; // not configured yet: keep it for later
    } catch (err) {
      this.logger.warn(`Leaderboard not reachable for game ${gameId}: ${(err as Error).message}`);
      await this.games.markReportFailed(gameId);
      return false;
    }
  }

  /** Re-sends all results that were not accepted yet. Returns how many were accepted now. */
  async reportPending(): Promise<number> {
    let accepted = 0;
    for (const { id } of await this.games.findUnreported()) {
      if (await this.report(id)) accepted++;
    }
    return accepted;
  }
}
