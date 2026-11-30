/**
 * Sorting criteria used by the game. All values are stored per 100 g of food.
 *
 * `usdaNutrientIds` lists the USDA FoodData Central nutrient IDs in order of
 * preference: Foundation foods report energy under 2047/2048 instead of 1008 and
 * sugar under 1063 ("Sugars, Total") instead of 2000.
 *
 * Water was part of the first design but was dropped: most foods contain 60–95 g,
 * so easy rounds can hardly be built (see README, section 2.2).
 */
export const CRITERIA = [
  { key: 'calories', nameSl: 'Kalorije', unit: 'kcal', usdaNutrientIds: [1008, 2047, 2048] },
  { key: 'protein', nameSl: 'Beljakovine', unit: 'g', usdaNutrientIds: [1003] },
  { key: 'fat', nameSl: 'Maščobe', unit: 'g', usdaNutrientIds: [1004] },
  { key: 'sugar', nameSl: 'Sladkor', unit: 'g', usdaNutrientIds: [2000, 1063] },
  { key: 'fiber', nameSl: 'Vlaknine', unit: 'g', usdaNutrientIds: [1079] },
] as const;

export type CriterionKey = (typeof CRITERIA)[number]['key'];

export const CRITERION_KEYS: readonly CriterionKey[] = CRITERIA.map((c) => c.key);
