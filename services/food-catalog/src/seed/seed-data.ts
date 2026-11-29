import { readFileSync } from 'node:fs';

/** Bump this when seed-data changes in a way that must be applied to existing databases. */
export const SEED_VERSION = 1;

export interface SeedCategory {
  id: number;
  key: string;
  nameSl: string;
  emoji: string;
}

export interface SeedFood {
  id: number;
  fdcId: number;
  name: string;
  nameSl: string;
  category: string;
  emoji: string;
  usdaDataType: string;
  calories: number;
  protein: number;
  fat: number;
  sugar: number;
  fiber: number;
}

export interface SeedData {
  categories: SeedCategory[];
  foods: SeedFood[];
}

// Same relative path from src/seed (tsx) and dist/seed (compiled).
const dataDir = new URL('../../prisma/seed-data/', import.meta.url);

export function loadSeedData(): SeedData {
  const read = <T>(file: string): T => JSON.parse(readFileSync(new URL(file, dataDir), 'utf8')) as T;
  return { categories: read<SeedCategory[]>('categories.json'), foods: read<SeedFood[]>('foods.json') };
}
