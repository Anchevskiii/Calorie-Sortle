import { Type, type Static } from 'typebox';

const nullableValue = (description: string) => Type.Union([Type.Number(), Type.Null()], { description });

export const UsdaSearchQuery = Type.Object({
  q: Type.String({ minLength: 2, maxLength: 100, description: 'Search text in English (USDA names are English)', examples: ['mango'] }),
  page: Type.Integer({ minimum: 1, maximum: 50, default: 1 }),
  pageSize: Type.Integer({ minimum: 1, maximum: 50, default: 20 }),
});

export const UsdaSearchResultSchema = Type.Object({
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

export type UsdaSearchQueryInput = Static<typeof UsdaSearchQuery>;
export type UsdaSearchResult = Static<typeof UsdaSearchResultSchema>;
