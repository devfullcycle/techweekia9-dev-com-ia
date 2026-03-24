import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from './entities/category.entity.js';

@Injectable()
export class CategoriesRepository {
  constructor(
    @InjectRepository(Category)
    private readonly repo: Repository<Category>,
  ) {}

  findAll(): Promise<Category[]> {
    return this.repo.find({ order: { order: 'ASC', name: 'ASC' } });
  }

  findById(id: string): Promise<Category | null> {
    return this.repo.findOneBy({ id });
  }

  findBySlug(slug: string): Promise<Category | null> {
    return this.repo.findOneBy({ slug });
  }

  save(category: Category): Promise<Category> {
    return this.repo.save(category);
  }

  async delete(id: string): Promise<void> {
    await this.repo.delete(id);
  }
}
