import { conflict, notFound } from '../errors.js';
import type { CategoriesRepository } from './categories.repository.js';
import type { CategoryDto, CategoryInput } from './categories.schemas.js';

type CategoryRow = NonNullable<Awaited<ReturnType<CategoriesRepository['findById']>>>;

const toDto = ({ _count, ...category }: CategoryRow): CategoryDto => ({ ...category, foodCount: _count.foods });

/** Business rules for categories. */
export class CategoriesService {
  constructor(private readonly repository: CategoriesRepository) {}

  async list(): Promise<CategoryDto[]> {
    return (await this.repository.findAll()).map(toDto);
  }

  async create(input: CategoryInput): Promise<CategoryDto> {
    await this.ensureKeyIsFree(input.key);
    return toDto(await this.repository.create(input));
  }

  async update(id: number, input: CategoryInput): Promise<CategoryDto> {
    const existing = await this.getRow(id);
    if (existing.key !== input.key) await this.ensureKeyIsFree(input.key);
    return toDto(await this.repository.update(id, input));
  }

  /** A category can only be deleted when it has no foods (D20). */
  async delete(id: number): Promise<void> {
    const existing = await this.getRow(id);
    if (existing._count.foods > 0) {
      throw conflict(`Category ${id} still has ${existing._count.foods} foods. Move or delete them first.`);
    }
    await this.repository.delete(id);
  }

  private async getRow(id: number): Promise<CategoryRow> {
    const category = await this.repository.findById(id);
    if (!category) throw notFound(`Category ${id} does not exist`);
    return category;
  }

  private async ensureKeyIsFree(key: string): Promise<void> {
    if (await this.repository.findByKey(key)) throw conflict(`A category with key "${key}" already exists`);
  }
}
