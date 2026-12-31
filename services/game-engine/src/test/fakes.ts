import { Logger, type LogEntry } from '@caloriesort/logging';
import { ServiceUnavailableException } from '@nestjs/common';
import {
  FoodCatalogClient,
  NotEnoughFoodsError,
  type CatalogFood,
  type CatalogSample,
  type SampleRequest,
} from '../clients/food-catalog.client.js';
import { LeaderboardClient, type GameResultPayload, type SubmitOutcome } from '../clients/leaderboard.client.js';
import { Clock } from '../common/clock.js';

/**
 * Stand-in for Food Catalog. Food N has values that grow with N for every criterion, so the
 * correct order of a round is always "IDs from small to large". Foods are returned largest first,
 * so the shown order is never already correct.
 */
export class FakeFoodCatalog extends FoodCatalogClient {
  readonly foods: CatalogFood[] = Array.from({ length: 60 }, (_, i) => {
    const id = i + 1;
    return {
      id,
      nameSl: `Živilo ${id}`,
      emoji: id % 2 ? '🍎' : null,
      imageUrl: null,
      isActive: true,
      category: { emoji: '🥦' },
      calories: id * 10,
      protein: id * 1.5,
      fat: id * 0.7,
      sugar: id * 0.9,
      fiber: id * 0.3,
    };
  });
  requests: SampleRequest[] = [];
  available = true;
  /** Criteria for which the wanted difficulty "does not exist" (exactMatch false). */
  inexactCriteria = new Set<string>();

  async sample(request: SampleRequest): Promise<CatalogSample> {
    if (!this.available) throw new ServiceUnavailableException('Food Catalog is not available');
    this.requests.push(request);
    const pool = this.foods.filter((f) => f.isActive && !request.excludeIds.includes(f.id));
    if (pool.length < request.count) throw new NotEnoughFoodsError('not enough');

    const exact = !this.inexactCriteria.has(request.criterion);
    const picked = pool.slice(0, request.count).reverse();
    return {
      criterion: request.criterion,
      difficulty: exact ? request.difficulty : request.difficulty === 'hard' ? 'medium' : 'hard',
      exactMatch: exact,
      foods: picked.map((f) => ({
        id: f.id,
        nameSl: f.nameSl,
        emoji: f.emoji ?? f.category.emoji,
        imageUrl: null,
        value: f[request.criterion as 'calories'],
      })),
    };
  }

  async getFoods(ids: number[]): Promise<CatalogFood[]> {
    if (!this.available) throw new ServiceUnavailableException('Food Catalog is not available');
    return this.foods.filter((f) => ids.includes(f.id));
  }
}

/** Stand-in for Leaderboard that records the results it receives. */
export class FakeLeaderboard extends LeaderboardClient {
  results: GameResultPayload[] = [];
  mode: 'accept' | 'down' | 'reject' = 'accept';

  async submitResult(payload: GameResultPayload): Promise<SubmitOutcome> {
    if (this.mode === 'down') throw new Error('connection refused');
    if (this.mode === 'reject') return { status: 'rejected', reason: 'HTTP 409: different result for the same game' };
    this.results.push(payload);
    return { status: 'accepted' };
  }
}

/** A clock the tests can move forward. */
export class FakeClock extends Clock {
  current = new Date('2026-11-29T10:00:00.000Z');

  now(): Date {
    return new Date(this.current);
  }

  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}

/** A logger that keeps the logs in `published` instead of sending them to RabbitMQ. */
export function fakeLogger(published: LogEntry[] = []): Logger {
  return new Logger('game-engine', { publish: async (entry) => void published.push(entry), close: async () => {} });
}
