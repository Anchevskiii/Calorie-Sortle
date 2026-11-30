/**
 * One-off script that builds prisma/seed-data/foods.json from USDA FoodData Central.
 *
 * Run it by hand (needs USDA_API_KEY in .env):  npm run seed:build
 *
 * 1. Every entry in scripts/seed-sources.json without an `fdcId` is looked up by
 *    its `query` in the SR Legacy data set. The found ID is written back to the
 *    sources file, so later runs are repeatable and need no searching.
 * 2. Nutrient values are fetched for all entries and rounded to one decimal.
 * 3. Foods missing any of the five values are left out (D31: a missing value
 *    means "not analysed", only an explicit 0 from USDA is a real zero).
 *
 * The service itself never calls USDA at start-up; it only loads foods.json.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { completeValues, mapNutrients, type UsdaFood } from '../src/usda/usda.mapper.js';

const API = 'https://api.nal.usda.gov/fdc/v1';
const SOURCES_FILE = new URL('./seed-sources.json', import.meta.url);
const CATEGORIES_FILE = new URL('../prisma/seed-data/categories.json', import.meta.url);
const FOODS_FILE = new URL('../prisma/seed-data/foods.json', import.meta.url);

interface Source {
  id?: number;
  category: string;
  nameSl: string;
  emoji: string;
  query: string;
  fdcId?: number;
  usdaDescription?: string;
}

interface SeedFood {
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

const apiKey = process.env.USDA_API_KEY;
if (!apiKey) {
  console.error('USDA_API_KEY is missing. Add it to .env (free key: https://api.data.gov/signup/).');
  process.exit(1);
}

async function usda<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API}${path}?api_key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`USDA ${path} failed with HTTP ${res.status}`);
  return (await res.json()) as T;
}

const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** Writes one JSON object per line, which keeps the files easy to review in a diff. */
function writeJsonLines(file: URL, items: unknown[]): void {
  writeFileSync(file, `[\n${items.map((i) => `  ${JSON.stringify(i)}`).join(',\n')}\n]\n`);
}

const sources: Source[] = JSON.parse(readFileSync(SOURCES_FILE, 'utf8'));
const categoryKeys = new Set<string>(JSON.parse(readFileSync(CATEGORIES_FILE, 'utf8')).map((c: { key: string }) => c.key));

// Stable IDs: once an entry has an ID it keeps it, new entries get the next free one.
let nextId = Math.max(0, ...sources.map((s) => s.id ?? 0)) + 1;
for (const s of sources) {
  if (!categoryKeys.has(s.category)) throw new Error(`Unknown category "${s.category}" for ${s.nameSl}`);
  s.id ??= nextId++;
}

// 1. Look up missing fdcIds.
const inexact: string[] = [];
for (const s of sources.filter((x) => x.fdcId === undefined)) {
  const result = await usda<{ foods?: UsdaFood[] }>('/foods/search', {
    // The search syntax treats quotes, brackets and slashes specially, so search by plain words.
    query: s.query.replace(/["()/%;]/g, ' '),
    dataType: ['SR Legacy'],
    pageSize: 10,
  });
  const foods = result.foods ?? [];
  const exact = foods.find((f) => normalize(f.description) === normalize(s.query));
  const chosen = exact ?? foods[0];
  if (!chosen) {
    console.warn(`No USDA match for "${s.query}" (${s.nameSl})`);
    continue;
  }
  if (!exact) inexact.push(`${s.nameSl}: asked "${s.query}", got "${chosen.description}"`);
  s.fdcId = chosen.fdcId;
  s.usdaDescription = chosen.description;
}

const ids = sources.flatMap((s) => (s.fdcId === undefined ? [] : [s.fdcId]));
const duplicates = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
if (duplicates.length > 0 || inexact.length > 0) {
  // Save what was found so far and stop: matches must be checked by hand first.
  writeJsonLines(SOURCES_FILE, sources);
  if (inexact.length) console.log(`Check these matches (no exact description found):\n- ${inexact.join('\n- ')}`);
  for (const d of duplicates) {
    console.log(`fdcId ${d} is used by: ${sources.filter((s) => s.fdcId === d).map((s) => s.nameSl).join(', ')}`);
  }
  console.log('\nFix the query (or set fdcId) in scripts/seed-sources.json and run again.');
  process.exit(1);
}

// 2. Fetch nutrient values, 20 foods per request (USDA limit).
const details = new Map<number, UsdaFood>();
for (let i = 0; i < ids.length; i += 20) {
  for (const food of await usda<UsdaFood[]>('/foods', { fdcIds: ids.slice(i, i + 20) })) {
    details.set(food.fdcId, food);
  }
}

// 3. Map to seed rows.
const seedFoods: SeedFood[] = [];
const skipped: string[] = [];
for (const s of sources) {
  const food = s.fdcId === undefined ? undefined : details.get(s.fdcId);
  if (!food) {
    skipped.push(`${s.nameSl}: not found in USDA`);
    continue;
  }
  s.usdaDescription = food.description;

  // Same mapping as POST /foods/import (src/usda/usda.mapper.ts).
  const mapped = mapNutrients(food.foodNutrients);
  const values = completeValues(mapped);
  if (!values) {
    skipped.push(`${s.nameSl}: missing ${mapped.missing.join(', ')}`);
    continue;
  }

  seedFoods.push({
    id: s.id!,
    fdcId: food.fdcId,
    name: food.description,
    nameSl: s.nameSl,
    category: s.category,
    emoji: s.emoji,
    usdaDataType: food.dataType,
    ...values,
  });
}

writeJsonLines(SOURCES_FILE, sources);
writeJsonLines(FOODS_FILE, seedFoods);

console.log(`\nWrote ${seedFoods.length} foods to prisma/seed-data/foods.json`);
if (inexact.length) console.log(`\nCheck these matches (no exact description found):\n- ${inexact.join('\n- ')}`);
if (skipped.length) console.log(`\nLeft out (${skipped.length}):\n- ${skipped.join('\n- ')}`);
