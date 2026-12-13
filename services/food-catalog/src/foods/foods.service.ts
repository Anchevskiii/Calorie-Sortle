import type { CategoriesRepository } from '../categories/categories.repository.js';
import { parseIdList } from '../common/schemas.js';
import { badRequest, conflict, notFound, unprocessable } from '../errors.js';
import type { UsdaApi } from '../usda/usda.client.js';
import type { UsdaSearchQueryInput, UsdaSearchResult } from '../usda/usda.schemas.js';
import { completeValues, mapNutrients, type NutrientValues } from '../usda/usda.mapper.js';
import type { FoodRow, FoodsRepository } from './foods.repository.js';
import type {
  FoodDto,
  FoodImportInput,
  FoodInput,
  FoodListQueryInput,
  SampleDto,
  SampleQueryInput,
} from './foods.schemas.js';
import { NotEnoughFoodsError, sampleFoods } from './sampling.js';

const round1 = (n: number) => Math.round(n * 10) / 10;

const toDto = (food: FoodRow): FoodDto => ({
  ...food,
  createdAt: food.createdAt.toISOString(),
  updatedAt: food.updatedAt.toISOString(),
});

/** Business rules for foods. */
export class FoodsService {
  constructor(
    private readonly foods: FoodsRepository,
    private readonly categories: CategoriesRepository,
    private readonly usda: UsdaApi,
    private readonly random: () => number = Math.random,
  ) {}

  async list(query: FoodListQueryInput) {
    const { page, pageSize } = query;
    const { rows, total } = await this.foods.list(
      { q: query.q, categoryKey: query.category, ids: parseIdList(query.ids), active: query.active },
      (page - 1) * pageSize,
      pageSize,
    );
    return { items: rows.map(toDto), page, pageSize, total };
  }

  async get(id: number): Promise<FoodDto> {
    return toDto(await this.getRow(id));
  }

  /** Adds a food that is not in USDA. Its "USDA name" is the Slovenian name and its source is "manual". */
  async create(input: FoodInput): Promise<FoodDto> {
    await this.ensureNameIsFree(input.nameSl);
    const data = await this.toWriteData(input, input);
    return toDto(await this.foods.create({ ...data, name: data.nameSl, source: 'manual' }));
  }

  /**
   * Adds the USDA food the admin picked from GET /usda/search (D19). The values come
   * from USDA, the admin only gives the Slovenian name, category and emoji.
   */
  async importFromUsda(input: FoodImportInput): Promise<FoodDto> {
    const existing = await this.foods.findByFdcId(input.fdcId);
    if (existing) {
      throw conflict(`USDA food ${input.fdcId} is already in the catalog as "${existing.nameSl}" (food ${existing.id})`);
    }
    await this.ensureNameIsFree(input.nameSl);

    const usdaFood = await this.usda.getFood(input.fdcId);
    const mapped = mapNutrients(usdaFood.foodNutrients);
    const values = completeValues(mapped);
    if (!values) {
      throw unprocessable(`USDA food ${input.fdcId} has no value for: ${mapped.missing.join(', ')}`);
    }

    const data = await this.toWriteData({ ...input, isActive: true }, values);
    return toDto(
      await this.foods.create({
        ...data,
        fdcId: usdaFood.fdcId,
        name: usdaFood.description,
        usdaDataType: usdaFood.dataType,
        source: 'usda',
      }),
    );
  }

  /** Search in USDA for the admin, with each result marked as importable or already in the catalog (D19, D32). */
  async searchUsda(query: UsdaSearchQueryInput): Promise<UsdaSearchResult> {
    const page = await this.usda.search(query.q, query.page, query.pageSize);
    const inCatalog = new Map(
      (await this.foods.findByFdcIds(page.foods.map((f) => f.fdcId))).map((f) => [f.fdcId, { id: f.id, nameSl: f.nameSl }]),
    );

    return {
      page: query.page,
      totalHits: page.totalHits,
      items: page.foods.map((food) => {
        const { values, missing } = mapNutrients(food.foodNutrients);
        const catalogFood = inCatalog.get(food.fdcId) ?? null;
        return {
          fdcId: food.fdcId,
          description: food.description,
          dataType: food.dataType,
          values,
          missing,
          importable: missing.length === 0 && catalogFood === null,
          catalogFood,
        };
      }),
    };
  }

  /** Replaces all editable fields. The USDA name, USDA ID and source stay as they are. */
  async update(id: number, input: FoodInput): Promise<FoodDto> {
    await this.getRow(id);
    await this.ensureNameIsFree(input.nameSl, id);
    return toDto(await this.foods.update(id, await this.toWriteData(input, input)));
  }

  async delete(id: number): Promise<void> {
    await this.getRow(id);
    await this.foods.delete(id);
  }

  /**
   * Picks foods for one game round (used by Game Engine). Only active foods that
   * were not shown yet are considered. Answers 422 when there are not enough (D21).
   */
  async sample(query: SampleQueryInput): Promise<SampleDto> {
    const rows = await this.foods.findSampleCandidates(parseIdList(query.excludeIds));
    const candidates = rows.map((row) => ({ id: row.id, value: row[query.criterion] }));

    try {
      const result = sampleFoods(candidates, query.count, query.difficulty, { random: this.random });
      const byId = new Map(rows.map((row) => [row.id, row]));
      return {
        criterion: query.criterion,
        requestedDifficulty: query.difficulty,
        difficulty: result.difficulty,
        exactMatch: result.exactMatch,
        minGap: Math.round(result.minGap * 1000) / 1000,
        foods: result.foods.map(({ id, value }) => {
          const row = byId.get(id)!;
          return {
            id,
            nameSl: row.nameSl,
            emoji: row.emoji ?? row.category.emoji,
            imageUrl: row.imageUrl,
            categoryKey: row.category.key,
            value,
          };
        }),
      };
    } catch (err) {
      if (err instanceof NotEnoughFoodsError) throw unprocessable(err.message);
      throw err;
    }
  }

  private async getRow(id: number): Promise<FoodRow> {
    const food = await this.foods.findById(id);
    if (!food) throw notFound(`Food ${id} does not exist`);
    return food;
  }

  /** No two foods with the same Slovenian name (D32). */
  private async ensureNameIsFree(nameSl: string, exceptId?: number): Promise<void> {
    const other = await this.foods.findByNameSl(nameSl.trim(), exceptId);
    if (other) throw conflict(`A food named "${other.nameSl}" already exists (food ${other.id})`);
  }

  private async toWriteData(
    input: Pick<FoodInput, 'nameSl' | 'categoryKey' | 'emoji' | 'imageUrl' | 'isActive'>,
    rawValues: NutrientValues,
  ) {
    const category = await this.categories.findByKey(input.categoryKey);
    if (!category) throw badRequest(`Unknown category "${input.categoryKey}"`);

    const values = {
      calories: round1(rawValues.calories),
      protein: round1(rawValues.protein),
      fat: round1(rawValues.fat),
      sugar: round1(rawValues.sugar),
      fiber: round1(rawValues.fiber),
    };
    // Sugar and fiber are part of the carbohydrates, so these four parts cannot weigh more than the food itself.
    if (values.protein + values.fat + values.sugar + values.fiber > 100.5) {
      throw badRequest('protein + fat + sugar + fiber cannot be more than 100 g per 100 g');
    }

    return {
      nameSl: input.nameSl.trim(),
      categoryId: category.id,
      ...values,
      emoji: input.emoji ?? null,
      imageUrl: input.imageUrl ?? null,
      isActive: input.isActive ?? true,
    };
  }
}
