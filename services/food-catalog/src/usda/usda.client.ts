import { HttpError, notFound } from '../errors.js';
import type { UsdaFood } from './usda.mapper.js';

const API = 'https://api.nal.usda.gov/fdc/v1';

/** Data types with values per 100 g (Branded foods use serving sizes, so they are not used). */
export const USDA_DATA_TYPES = ['SR Legacy', 'Foundation'];

export interface UsdaSearchPage {
  foods: UsdaFood[];
  totalHits: number;
}

/** What the rest of the service needs from USDA. Tests replace it with a fake. */
export interface UsdaApi {
  search(query: string, page: number, pageSize: number): Promise<UsdaSearchPage>;
  getFood(fdcId: number): Promise<UsdaFood>;
}

const unavailable = (reason: string) => new HttpError(503, `USDA FoodData Central is not available: ${reason}`);

/** Adapter for the USDA FoodData Central REST API. */
export class UsdaClient implements UsdaApi {
  constructor(
    private readonly apiKey: string | undefined,
    private readonly timeoutMs = 10_000,
  ) {}

  async search(query: string, page: number, pageSize: number): Promise<UsdaSearchPage> {
    const body = await this.request<{ foods?: UsdaFood[]; totalHits?: number }>('/foods/search', {
      method: 'POST',
      body: JSON.stringify({ query, dataType: USDA_DATA_TYPES, pageNumber: page, pageSize }),
    });
    return { foods: body.foods ?? [], totalHits: body.totalHits ?? 0 };
  }

  async getFood(fdcId: number): Promise<UsdaFood> {
    return this.request<UsdaFood>(`/food/${fdcId}`, { method: 'GET' }, `USDA has no food with ID ${fdcId}`);
  }

  private async request<T>(path: string, init: RequestInit, notFoundMessage?: string): Promise<T> {
    if (!this.apiKey) throw unavailable('USDA_API_KEY is not configured');

    let res: Response;
    try {
      res = await fetch(`${API}${path}?api_key=${encodeURIComponent(this.apiKey)}`, {
        ...init,
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      throw unavailable('no response');
    }

    if (res.status === 404 && notFoundMessage) throw notFound(notFoundMessage);
    if (!res.ok) throw unavailable(`HTTP ${res.status}`);
    return (await res.json()) as T;
  }
}
