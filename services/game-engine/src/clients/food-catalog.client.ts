import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { correlationHeader } from '../common/logging.js';
import { AppConfig } from '../config.js';
import type { Difficulty } from '../rules/settings.js';

/** One food of a round as Food Catalog returns it (with the value of the round's criterion). */
export interface CatalogRoundFood {
  id: number;
  nameSl: string;
  emoji: string;
  imageUrl: string | null;
  value: number;
}

export interface CatalogSample {
  criterion: string;
  difficulty: Difficulty;
  exactMatch: boolean;
  foods: CatalogRoundFood[];
}

/** A food with all five values (GET /foods?ids=…), used for daily challenges set by hand. */
export interface CatalogFood {
  id: number;
  nameSl: string;
  emoji: string | null;
  imageUrl: string | null;
  isActive: boolean;
  category: { emoji: string };
  calories: number;
  protein: number;
  fat: number;
  sugar: number;
  fiber: number;
}

export interface SampleRequest {
  criterion: string;
  difficulty: Difficulty;
  count: number;
  excludeIds: number[];
}

/** Food Catalog answered 422: not enough foods with different values (D21). */
export class NotEnoughFoodsError extends Error {}

/** What Game Engine needs from Food Catalog. Tests replace it with a fake. */
export abstract class FoodCatalogClient {
  abstract sample(request: SampleRequest): Promise<CatalogSample>;
  abstract getFoods(ids: number[]): Promise<CatalogFood[]>;
}

@Injectable()
export class HttpFoodCatalogClient extends FoodCatalogClient {
  private readonly logger = new Logger(HttpFoodCatalogClient.name);

  constructor(private readonly config: AppConfig) {
    super();
  }

  async sample({ criterion, difficulty, count, excludeIds }: SampleRequest): Promise<CatalogSample> {
    const query = new URLSearchParams({ criterion, difficulty, count: String(count) });
    if (excludeIds.length) query.set('excludeIds', excludeIds.join(','));
    return this.get<CatalogSample>(`/foods/sample?${query}`);
  }

  async getFoods(ids: number[]): Promise<CatalogFood[]> {
    const query = new URLSearchParams({ ids: ids.join(','), pageSize: '100' });
    return (await this.get<{ items: CatalogFood[] }>(`/foods?${query}`)).items;
  }

  private async get<T>(path: string): Promise<T> {
    let res: Response;
    try {
      res = await fetch(`${this.config.foodCatalogUrl}${path}`, {
        headers: correlationHeader(),
        signal: AbortSignal.timeout(5000),
      });
    } catch (err) {
      this.logger.warn(`Food Catalog did not answer: ${(err as Error).message}`);
      throw new ServiceUnavailableException('Food Catalog is not available');
    }
    if (res.status === 422) throw new NotEnoughFoodsError(await res.text());
    if (!res.ok) {
      this.logger.warn(`Food Catalog answered HTTP ${res.status} for ${path}`);
      throw new ServiceUnavailableException('Food Catalog is not available');
    }
    return (await res.json()) as T;
  }
}
