import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type, type Static } from 'typebox';
import { errorResponse } from '../common/schemas.js';
import type { FoodsRepository } from '../foods/foods.repository.js';
import type { UsdaApi } from './usda.client.js';
import { mapNutrients } from './usda.mapper.js';

const nullableValue = (description: string) => Type.Union([Type.Number(), Type.Null()], { description });

const SearchQuery = Type.Object({
  q: Type.String({ minLength: 2, maxLength: 100, description: 'Search text in English (USDA names are English)', examples: ['mango'] }),
  page: Type.Integer({ minimum: 1, maximum: 50, default: 1 }),
  pageSize: Type.Integer({ minimum: 1, maximum: 50, default: 20 }),
});

const SearchResultSchema = Type.Object({
  items: Type.Array(
    Type.Object({
      fdcId: Type.Integer({ examples: [169910] }),
      description: Type.String({ examples: ['Mangos, raw'] }),
      dataType: Type.String({ examples: ['SR Legacy'] }),
      values: Type.Object({
        calories: nullableValue('kcal per 100 g, null if USDA has no value'),
        protein: nullableValue('g per 100 g'),
        fat: nullableValue('g per 100 g'),
        sugar: nullableValue('g per 100 g'),
        fiber: nullableValue('g per 100 g'),
      }),
      missing: Type.Array(Type.String(), { description: 'Criteria USDA has no value for' }),
      importable: Type.Boolean({ description: 'True when all five values exist and the food is not in the catalog yet' }),
      catalogFood: Type.Union([Type.Object({ id: Type.Integer(), nameSl: Type.String() }), Type.Null()], {
        description: 'The catalog food with this USDA ID, if it was already added',
      }),
    }),
  ),
  page: Type.Integer(),
  totalHits: Type.Integer({ description: 'Number of USDA results on all pages' }),
});

type SearchResult = Static<typeof SearchResultSchema>;

/** Search in USDA for the admin, with each result marked as importable or already in the catalog (D19, D32). */
export async function searchUsda(
  usda: UsdaApi,
  foods: FoodsRepository,
  query: Static<typeof SearchQuery>,
): Promise<SearchResult> {
  const page = await usda.search(query.q, query.page, query.pageSize);
  const inCatalog = new Map(
    (await foods.findByFdcIds(page.foods.map((f) => f.fdcId))).map((f) => [f.fdcId, { id: f.id, nameSl: f.nameSl }]),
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

export const usdaRoutes: FastifyPluginAsyncTypebox<{ usda: UsdaApi; foods: FoodsRepository }> = async (app, { usda, foods }) => {
  app.get(
    '/usda/search',
    {
      schema: {
        tags: ['usda'],
        summary: 'Search foods in USDA FoodData Central',
        description:
          'Searches the SR Legacy and Foundation data sets by name (in English). Each result shows the five values, ' +
          'which of them are missing and whether the food is already in the catalog. The admin then imports a result with ' +
          'POST /foods/import. Internal: used by the Admin service, not exposed through the API Gateway.',
        querystring: SearchQuery,
        response: {
          200: SearchResultSchema,
          400: errorResponse('Invalid query'),
          503: errorResponse('USDA is not available or USDA_API_KEY is not configured'),
        },
      },
    },
    async (request) => searchUsda(usda, foods, request.query),
  );
};
