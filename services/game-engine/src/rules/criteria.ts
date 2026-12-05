/** Sorting criteria (same keys as Food Catalog GET /criteria). All values are per 100 g. */
export const CRITERIA = [
  { key: 'calories', nameSl: 'Kalorije', unit: 'kcal' },
  { key: 'protein', nameSl: 'Beljakovine', unit: 'g' },
  { key: 'fat', nameSl: 'Maščobe', unit: 'g' },
  { key: 'sugar', nameSl: 'Sladkor', unit: 'g' },
  { key: 'fiber', nameSl: 'Vlaknine', unit: 'g' },
] as const;

export type CriterionKey = (typeof CRITERIA)[number]['key'];

export const CRITERION_KEYS: CriterionKey[] = CRITERIA.map((c) => c.key);

export function criterionInfo(key: string) {
  const criterion = CRITERIA.find((c) => c.key === key);
  if (!criterion) throw new Error(`Unknown criterion "${key}"`);
  return criterion;
}
