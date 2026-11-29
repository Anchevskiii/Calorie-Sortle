import { Type, type Static } from 'typebox';
import { IdListString } from '../common/schemas.js';
import type { CriterionKey } from '../criteria/criteria.js';
import type { Difficulty } from './sampling.js';

const value = (description: string, maximum: number, example: number) =>
  Type.Number({ minimum: 0, maximum, description, examples: [example] });

/** The five criterion values, all per 100 g. */
const Values = {
  calories: value('Energy in kcal per 100 g', 1000, 52),
  protein: value('Protein in g per 100 g', 100, 0.3),
  fat: value('Fat in g per 100 g', 100, 0.2),
  sugar: value('Sugar in g per 100 g', 100, 10.4),
  fiber: value('Fiber in g per 100 g', 100, 2.4),
};

const Nullable = <T extends Parameters<typeof Type.Union>[0][number]>(schema: T) => Type.Union([schema, Type.Null()]);

// Written out as literals so TypeScript knows the exact allowed values.
export const CriterionKeySchema = Type.Enum(['calories', 'protein', 'fat', 'sugar', 'fiber'], {
  description: 'Criterion to sort by',
});
const difficultyUnion = (description: string) => Type.Enum(['easy', 'medium', 'hard'], { description });
export const DifficultySchema = difficultyUnion('Requested difficulty');

// Compile-time check that the schemas list the same values as the domain types.
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const criteriaMatch: Same<Static<typeof CriterionKeySchema>, CriterionKey> = true;
const difficultiesMatch: Same<Static<typeof DifficultySchema>, Difficulty> = true;
void criteriaMatch;
void difficultiesMatch;

export const FoodSchema = Type.Object({
  id: Type.Integer({ examples: [1] }),
  fdcId: Nullable(Type.Integer({ description: 'USDA FoodData Central ID, null for foods added by hand', examples: [171688] })),
  name: Type.String({ description: 'Original USDA description', examples: ['Apples, raw, with skin'] }),
  nameSl: Type.String({ examples: ['Jabolko'] }),
  category: Type.Object({
    id: Type.Integer(),
    key: Type.String({ examples: ['fruit'] }),
    nameSl: Type.String({ examples: ['Sadje'] }),
    emoji: Type.String({ examples: ['🍎'] }),
  }),
  ...Values,
  emoji: Nullable(Type.String({ examples: ['🍎'] })),
  imageUrl: Nullable(Type.String()),
  source: Type.Enum(['usda', 'manual']),
  usdaDataType: Nullable(Type.String({ examples: ['SR Legacy'] })),
  isActive: Type.Boolean({ description: 'Hidden foods never appear in a game' }),
  createdAt: Type.String({ format: 'date-time' }),
  updatedAt: Type.String({ format: 'date-time' }),
});

/** Body for POST /foods and PUT /foods/:id. */
export const FoodBody = Type.Object(
  {
    nameSl: Type.String({ minLength: 1, maxLength: 80, examples: ['Jabolko'] }),
    categoryKey: Type.String({ minLength: 1, maxLength: 40, examples: ['fruit'] }),
    ...Values,
    emoji: Type.Optional(Nullable(Type.String({ minLength: 1, maxLength: 16, examples: ['🍎'] }))),
    imageUrl: Type.Optional(Nullable(Type.String({ format: 'uri', maxLength: 500 }))),
    isActive: Type.Optional(Type.Boolean({ default: true })),
  },
  { additionalProperties: false },
);

/** Body for POST /foods/import: the USDA food picked from GET /usda/search. */
export const FoodImportBody = Type.Object(
  {
    fdcId: Type.Integer({ minimum: 1, description: 'USDA ID of the picked search result', examples: [169910] }),
    nameSl: Type.String({ minLength: 1, maxLength: 80, examples: ['Mango'] }),
    categoryKey: Type.String({ minLength: 1, maxLength: 40, examples: ['fruit'] }),
    emoji: Type.Optional(Nullable(Type.String({ minLength: 1, maxLength: 16, examples: ['🥭'] }))),
  },
  { additionalProperties: false },
);

export const FoodListQuery = Type.Object({
  q: Type.Optional(Type.String({ minLength: 1, maxLength: 80, description: 'Search in Slovenian and USDA names' })),
  category: Type.Optional(Type.String({ description: 'Category key', examples: ['fruit'] })),
  ids: Type.Optional(IdListString('Only these food IDs')),
  active: Type.Optional(Type.Boolean({ description: 'Only active (true) or only hidden (false) foods' })),
  page: Type.Integer({ minimum: 1, default: 1 }),
  pageSize: Type.Integer({ minimum: 1, maximum: 100, default: 20 }),
});

export const FoodListSchema = Type.Object({
  items: Type.Array(FoodSchema),
  page: Type.Integer(),
  pageSize: Type.Integer(),
  total: Type.Integer({ description: 'Number of matching foods on all pages' }),
});

export const SampleQuery = Type.Object({
  criterion: CriterionKeySchema,
  difficulty: DifficultySchema,
  count: Type.Integer({ minimum: 2, maximum: 10, default: 5, description: 'Number of foods in the round' }),
  excludeIds: Type.Optional(IdListString('Foods already shown in this game')),
});

export const SampleSchema = Type.Object({
  criterion: CriterionKeySchema,
  requestedDifficulty: DifficultySchema,
  difficulty: difficultyUnion('Actual difficulty of the picked foods'),
  exactMatch: Type.Boolean({ description: 'False when the requested difficulty was not possible' }),
  minGap: Type.Number({ description: 'Smallest relative gap between neighbouring values (0–1)', examples: [0.52] }),
  foods: Type.Array(
    Type.Object({
      id: Type.Integer(),
      nameSl: Type.String({ examples: ['Jabolko'] }),
      emoji: Type.String({ description: 'Food emoji, or the category emoji if the food has none', examples: ['🍎'] }),
      imageUrl: Nullable(Type.String()),
      categoryKey: Type.String({ examples: ['fruit'] }),
      value: Type.Number({ description: 'Value of the criterion per 100 g', examples: [0.3] }),
    }),
  ),
});

export type FoodDto = Static<typeof FoodSchema>;
export type FoodInput = Static<typeof FoodBody>;
export type FoodImportInput = Static<typeof FoodImportBody>;
export type FoodListQueryInput = Static<typeof FoodListQuery>;
export type SampleQueryInput = Static<typeof SampleQuery>;
export type SampleDto = Static<typeof SampleSchema>;
