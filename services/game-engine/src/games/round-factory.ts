import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { FoodCatalogClient, NotEnoughFoodsError, type CatalogSample } from '../clients/food-catalog.client.js';
import { DailyService } from '../daily/daily.service.js';
import { difficultyForRound } from '../rules/difficulty.js';
import { correctOrder } from '../rules/order.js';
import { shuffle } from '../rules/random.js';
import type { Difficulty, GameMode, GameSettings } from '../rules/settings.js';
import type { NewRound } from './round-types.js';

export interface RoundContext {
  mode: GameMode;
  criteria: string[];
  settings: GameSettings;
  /** Day of the daily challenge, only for daily games. */
  dailyDay: string | null;
}

/** Builds the next round of a game: picks the difficulty and criterion and gets foods from Food Catalog. */
@Injectable()
export class RoundFactory {
  constructor(
    private readonly foodCatalog: FoodCatalogClient,
    private readonly daily: DailyService,
  ) {}

  async build(game: RoundContext, number: number, usedFoodIds: number[]): Promise<NewRound> {
    if (game.mode === 'daily') return this.daily.getRound(game.dailyDay!, number);

    const difficulty = difficultyForRound(number, game.settings.difficultyStep);
    // Foods already shown in this game are excluded (D2); if that leaves too few, repeats are allowed (D21).
    const sample = (await this.pick(game, difficulty, usedFoodIds)) ?? (await this.pick(game, difficulty, []));
    if (!sample) throw new ServiceUnavailableException('Not enough foods in the catalog for a round');

    const foods = sample.foods.map(({ id, nameSl, emoji, imageUrl, value }) => ({ id, nameSl, emoji, imageUrl, value }));
    return { number, criterion: sample.criterion, difficulty: sample.difficulty, foods, correctOrder: correctOrder(foods) };
  }

  /**
   * Tries the selected criteria in random order until one gives exactly the wanted difficulty (D5).
   * If none does, the first result (closest difficulty, decided by Food Catalog) is used.
   * Returns null when no criterion has enough foods.
   */
  private async pick(game: RoundContext, difficulty: Difficulty, excludeIds: number[]): Promise<CatalogSample | null> {
    let closest: CatalogSample | null = null;
    for (const criterion of shuffle(game.criteria)) {
      try {
        const sample = await this.foodCatalog.sample({ criterion, difficulty, count: game.settings.roundSize, excludeIds });
        if (sample.exactMatch) return sample;
        closest ??= sample;
      } catch (err) {
        if (!(err instanceof NotEnoughFoodsError)) throw err;
      }
    }
    return closest;
  }
}
