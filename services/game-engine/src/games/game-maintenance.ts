import { withCorrelation } from '@caloriesort/logging';
import { Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { AppConfig } from '../config.js';
import { GamesService } from './games.service.js';
import { ResultsReporter } from './results-reporter.js';

/**
 * Background job (every 30 s by default):
 * 1. closes timed games whose time is over, even if the browser sent nothing (D7);
 * 2. re-sends results Leaderboard has not accepted yet (D12).
 * A plain timer is enough here, so no extra scheduling library is needed.
 */
@Injectable()
export class GameMaintenance implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(GameMaintenance.name);
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(
    private readonly games: GamesService,
    private readonly reporter: ResultsReporter,
    private readonly config: AppConfig,
  ) {}

  onApplicationBootstrap(): void {
    if (this.config.maintenanceIntervalMs > 0) {
      // A run is not part of any request, so it gets its own correlation ID, which its calls to Leaderboard pass on.
      this.timer = setInterval(() => void withCorrelation(undefined, () => this.runOnce()), this.config.maintenanceIntervalMs);
      this.timer.unref();
    }
  }

  onApplicationShutdown(): void {
    clearInterval(this.timer);
  }

  async runOnce(): Promise<{ closed: number; reported: number }> {
    if (this.running) return { closed: 0, reported: 0 };
    this.running = true;
    try {
      const closed = await this.games.finishExpiredTimedGames();
      const reported = await this.reporter.reportPending();
      if (closed || reported) this.logger.log(`Closed ${closed} timed game(s), reported ${reported} result(s)`);
      return { closed, reported };
    } catch (err) {
      this.logger.warn(`Maintenance failed: ${(err as Error).message}`);
      return { closed: 0, reported: 0 };
    } finally {
      this.running = false;
    }
  }
}
