export interface RoundFood {
  id: number;
  /** Value of the round's criterion per 100 g. Values within one round are all different. */
  value: number;
}

/** Correct answer for a round: food IDs sorted from the smallest to the largest value. */
export function correctOrder(foods: readonly RoundFood[]): number[] {
  return [...foods].sort((a, b) => a.value - b.value).map((f) => f.id);
}

/**
 * Checks that a submitted order contains exactly the round's foods, each once.
 * Anything else (missing, extra or repeated IDs) is an invalid request (HTTP 400).
 */
export function isValidOrder(submitted: readonly number[], roundFoodIds: readonly number[]): boolean {
  if (submitted.length !== roundFoodIds.length) return false;

  const expected = new Set(roundFoodIds);
  const seen = new Set<number>();
  for (const id of submitted) {
    if (!expected.has(id) || seen.has(id)) return false;
    seen.add(id);
  }
  return true;
}
