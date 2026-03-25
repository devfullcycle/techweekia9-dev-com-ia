import { Injectable } from '@nestjs/common';
import { ConflictException } from '../common/exceptions/conflict.exception.js';
import { NotFoundException } from '../common/exceptions/not-found.exception.js';
import { CategoriesRepository } from './categories.repository.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';
import { Category } from './entities/category.entity.js';

@Injectable()
export class CategoriesService {
  constructor(private readonly repo: CategoriesRepository) {}

  findAll(): Promise<Category[]> {
    return this.repo.findAll();
  }

  async findOne(id: string): Promise<Category> {
    const category = await this.repo.findById(id);
    if (!category) throw new NotFoundException('Category', id);
    return category;
  }

  async create(dto: CreateCategoryDto): Promise<Category> {
    const slug = this.generateSlug(dto.name);
    const existing = await this.repo.findBySlug(slug);
    if (existing)
      throw new ConflictException(
        `Category with slug '${slug}' already exists`,
      );

    const category = new Category();
    category.name = dto.name;
    category.slug = slug;
    category.order = dto.order ?? 0;

    return this.repo.save(category);
  }

  async update(id: string, dto: UpdateCategoryDto): Promise<Category> {
    const category = await this.findOne(id);

    if (dto.name !== undefined && dto.name !== category.name) {
      const newSlug = this.generateSlug(dto.name);
      const existing = await this.repo.findBySlug(newSlug);
      if (existing && existing.id !== id) {
        throw new ConflictException(
          `Category with slug '${newSlug}' already exists`,
        );
      }
      category.name = dto.name;
      category.slug = newSlug;
    }

    if (dto.order !== undefined) category.order = dto.order;

    return this.repo.save(category);
  }

  async remove(id: string): Promise<void> {
    await this.findOne(id);
    await this.repo.delete(id);
  }

  private generateSlug(name: string): string {
    return name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-');
  }
}
