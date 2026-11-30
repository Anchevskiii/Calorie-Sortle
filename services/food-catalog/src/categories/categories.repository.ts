import type { PrismaClient } from '../db.js';
import type { CategoryInput } from './categories.schemas.js';

const withFoodCount = { _count: { select: { foods: true } } } as const;

/** All database access for categories. */
export class CategoriesRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findAll() {
    return this.prisma.category.findMany({ orderBy: { id: 'asc' }, include: withFoodCount });
  }

  findById(id: number) {
    return this.prisma.category.findUnique({ where: { id }, include: withFoodCount });
  }

  findByKey(key: string) {
    return this.prisma.category.findUnique({ where: { key } });
  }

  create(data: CategoryInput) {
    return this.prisma.category.create({ data, include: withFoodCount });
  }

  update(id: number, data: CategoryInput) {
    return this.prisma.category.update({ where: { id }, data, include: withFoodCount });
  }

  delete(id: number) {
    return this.prisma.category.delete({ where: { id } });
  }
}
