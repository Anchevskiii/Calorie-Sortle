import { CRITERIA, type CriterionKey } from '../criteria/criteria.js';

/**
 * A nutrient row as USDA returns it. The search endpoint uses `nutrientId` / `value`,
 * the food details endpoint uses `nutrient.id` / `amount`, so both shapes are accepted.
 */
export interface UsdaNutrientRow {
  nutrientId?: number;
  value?: number;
  nutrient?: { id?: number };
  amount?: number;
}

export interface UsdaFood {
  fdcId: number;
  description: string;
  dataType: string;
  foodNutrients?: UsdaNutrientRow[];
}

export type NutrientValues = Record<CriterionKey, number>;

export interface MappedNutrients {
  /** Values per 100 g rounded to one decimal; null when USDA does not list the nutrient. */
  values: Record<CriterionKey, number | null>;
  /** Criteria USDA has no value for. Such a food cannot be used in the game (D31). */
  missing: CriterionKey[];
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Maps USDA nutrient rows to the five criteria. Uses the preferred nutrient ID first
 * (e.g. energy 1008, then 2047/2048). An explicit 0 is a real zero; a missing row is
 * "not analysed" and is reported in `missing`, never replaced by 0.
 */
export function mapNutrients(rows: readonly UsdaNutrientRow[] = []): MappedNutrients {
  const amountOf = (id: number) => {
    const row = rows.find((r) => (r.nutrient?.id ?? r.nutrientId) === id);
    const amount = row?.amount ?? row?.value;
    return typeof amount === 'number' ? amount : undefined;
  };

  const values = {} as MappedNutrients['values'];
  const missing: CriterionKey[] = [];
  for (const criterion of CRITERIA) {
    const amount = criterion.usdaNutrientIds.map(amountOf).find((a) => a !== undefined);
    values[criterion.key] = amount === undefined ? null : round1(amount);
    if (amount === undefined) missing.push(criterion.key);
  }
  return { values, missing };
}

/** The values when all five are present, otherwise undefined. */
export function completeValues(mapped: MappedNutrients): NutrientValues | undefined {
  return mapped.missing.length === 0 ? (mapped.values as NutrientValues) : undefined;
}
