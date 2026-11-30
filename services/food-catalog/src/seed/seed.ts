import type { PrismaClient } from '../db.js';
import { SEED_VERSION, type SeedData } from './seed-data.js';

export interface SeedResult {
  applied: boolean;
  categories: number;
  foods: number;
}

/**
 * Loads the starting categories and foods. Safe to run on every start-up:
 * - each seed version is applied only once (table `seed_versions`), so foods the
 *   admin later deletes or edits stay that way;
 * - rows keep fixed IDs from the seed files, so other services and tests can rely on them;
 * - everything runs in one transaction: either all rows are added or none.
 */
export async function seedDatabase(prisma: PrismaClient, data: SeedData): Promise<SeedResult> {
  return prisma.$transaction(async (tx) => {
    const done = await tx.seedVersion.findUnique({ where: { version: SEED_VERSION } });
    if (done) return { applied: false, categories: 0, foods: 0 };

    const categories = await tx.category.createMany({ data: data.categories, skipDuplicates: true });

    const categoryIds = new Map((await tx.category.findMany({ select: { id: true, key: true } })).map((c) => [c.key, c.id]));
    const foods = await tx.food.createMany({
      skipDuplicates: true,
      data: data.foods.map(({ category, ...food }) => {
        const categoryId = categoryIds.get(category);
        if (categoryId === undefined) throw new Error(`Seed food ${food.id} has unknown category "${category}"`);
        return { ...food, categoryId, source: 'usda' as const };
      }),
    });

    // Rows were inserted with explicit IDs, so move the ID sequences past them.
    await tx.$executeRaw`SELECT setval(pg_get_serial_sequence('categories', 'id'), (SELECT COALESCE(MAX(id), 1) FROM categories))`;
    await tx.$executeRaw`SELECT setval(pg_get_serial_sequence('foods', 'id'), (SELECT COALESCE(MAX(id), 1) FROM foods))`;

    await tx.seedVersion.create({ data: { version: SEED_VERSION } });
    return { applied: true, categories: categories.count, foods: foods.count };
  });
}
