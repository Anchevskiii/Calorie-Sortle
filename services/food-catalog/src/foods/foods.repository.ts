import type { Prisma, PrismaClient } from '../generated/prisma/client.js';

const withCategory = { category: { select: { id: true, key: true, nameSl: true, emoji: true } } } as const;

export interface FoodFilter {
  q?: string;
  categoryKey?: string;
  ids?: number[];
  active?: boolean;
}

export type FoodRow = Prisma.FoodGetPayload<{ include: typeof withCategory }>;
export type FoodWriteData = Omit<Prisma.FoodUncheckedCreateInput, 'id' | 'createdAt' | 'updatedAt'>;

/** All database access for foods. */
export class FoodsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  /** One page of foods plus the total count, read in a single transaction. */
  async list(filter: FoodFilter, skip: number, take: number): Promise<{ rows: FoodRow[]; total: number }> {
    const where: Prisma.FoodWhereInput = {
      ...(filter.q && {
        OR: [
          { nameSl: { contains: filter.q, mode: 'insensitive' } },
          { name: { contains: filter.q, mode: 'insensitive' } },
        ],
      }),
      ...(filter.categoryKey && { category: { key: filter.categoryKey } }),
      ...(filter.ids?.length && { id: { in: filter.ids } }),
      ...(filter.active !== undefined && { isActive: filter.active }),
    };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.food.count({ where }),
      this.prisma.food.findMany({ where, include: withCategory, orderBy: { id: 'asc' }, skip, take }),
    ]);
    return { rows, total };
  }

  findById(id: number) {
    return this.prisma.food.findUnique({ where: { id }, include: withCategory });
  }

  findByFdcId(fdcId: number) {
    return this.prisma.food.findUnique({ where: { fdcId }, select: { id: true, nameSl: true } });
  }

  /** Foods already in the catalog for the given USDA IDs (used to mark search results). */
  findByFdcIds(fdcIds: number[]) {
    return this.prisma.food.findMany({ where: { fdcId: { in: fdcIds } }, select: { id: true, nameSl: true, fdcId: true } });
  }

  /** Another food with the same Slovenian name, ignoring letter case (D32). */
  findByNameSl(nameSl: string, exceptId?: number) {
    return this.prisma.food.findFirst({
      where: { nameSl: { equals: nameSl, mode: 'insensitive' }, ...(exceptId && { id: { not: exceptId } }) },
      select: { id: true, nameSl: true },
    });
  }

  create(data: FoodWriteData) {
    return this.prisma.food.create({ data, include: withCategory });
  }

  update(id: number, data: Partial<FoodWriteData>) {
    return this.prisma.food.update({ where: { id }, data, include: withCategory });
  }

  delete(id: number) {
    return this.prisma.food.delete({ where: { id } });
  }

  /** Only the columns needed to build a round, for active foods that were not shown yet. */
  findSampleCandidates(excludeIds: number[]) {
    return this.prisma.food.findMany({
      where: { isActive: true, ...(excludeIds.length && { id: { notIn: excludeIds } }) },
      select: {
        id: true,
        nameSl: true,
        emoji: true,
        imageUrl: true,
        calories: true,
        protein: true,
        fat: true,
        sugar: true,
        fiber: true,
        category: { select: { key: true, emoji: true } },
      },
    });
  }
}
