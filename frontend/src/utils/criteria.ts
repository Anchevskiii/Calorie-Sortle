import type { CriterionInfo } from '@/interfaces/common.interface';

export const CRITERIA: CriterionInfo[] = [
  { key: 'calories', label: 'Kalorije', unit: 'kcal / 100 g' },
  { key: 'protein', label: 'Beljakovine', unit: 'g / 100 g' },
  { key: 'fat', label: 'Maščobe', unit: 'g / 100 g' },
  { key: 'sugar', label: 'Sladkor', unit: 'g / 100 g' },
  { key: 'fiber', label: 'Vlaknine', unit: 'g / 100 g' },
];

export function getCriterionInfo(key: string): CriterionInfo {
  return (
    CRITERIA.find((item) => item.key === key) ?? {
      key: 'calories',
      label: key,
      unit: 'na 100 g',
    }
  );
}
