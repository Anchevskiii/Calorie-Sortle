import { HttpError, notFound } from '../errors.js';
import type { UsdaApi, UsdaSearchPage } from '../usda/usda.client.js';
import type { UsdaFood } from '../usda/usda.mapper.js';

const nutrients = (calories: number, protein: number, fat: number, sugar?: number, fiber?: number) =>
  [
    { nutrientId: 1008, value: calories },
    { nutrientId: 1003, value: protein },
    { nutrientId: 1004, value: fat },
    ...(sugar === undefined ? [] : [{ nutrientId: 2000, value: sugar }]),
    ...(fiber === undefined ? [] : [{ nutrientId: 1079, value: fiber }]),
  ];

/** A few USDA foods for tests. 999001/999002 are made-up IDs not in the seed; 171688 (apple) is in the seed. */
export const FAKE_USDA_FOODS: UsdaFood[] = [
  { fdcId: 999001, description: 'Papayas, raw', dataType: 'SR Legacy', foodNutrients: nutrients(43, 0.47, 0.26, 7.82, 1.7) },
  { fdcId: 999002, description: 'Papaya nectar, canned', dataType: 'SR Legacy', foodNutrients: nutrients(57, 0.17, 0.15, 13.2) },
  { fdcId: 171688, description: 'Apples, raw, with skin', dataType: 'SR Legacy', foodNutrients: nutrients(52, 0.26, 0.17, 10.39, 2.4) },
];

/** In-memory stand-in for USDA FoodData Central, so tests never call the real API. */
export class FakeUsda implements UsdaApi {
  available = true;

  async search(query: string, page: number, pageSize: number): Promise<UsdaSearchPage> {
    this.ensureAvailable();
    const words = query.toLowerCase().split(/\s+/);
    const hits = FAKE_USDA_FOODS.filter((f) => words.every((w) => f.description.toLowerCase().includes(w.replace(/s$/, ''))));
    return { foods: hits.slice((page - 1) * pageSize, page * pageSize), totalHits: hits.length };
  }

  async getFood(fdcId: number): Promise<UsdaFood> {
    this.ensureAvailable();
    const food = FAKE_USDA_FOODS.find((f) => f.fdcId === fdcId);
    if (!food) throw notFound(`USDA has no food with ID ${fdcId}`);
    return food;
  }

  private ensureAvailable(): void {
    if (!this.available) throw new HttpError(503, 'USDA FoodData Central is not available: no response');
  }
}
