import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProductQueryDto } from './dto/product-query.dto.js';
import { Product } from './entities/product.entity.js';
import { SortBy } from './enums/sort-by.enum.js';

@Injectable()
export class ProductsRepository {
  constructor(
    @InjectRepository(Product)
    private readonly repo: Repository<Product>,
  ) {}

  async findWithFilters(query: ProductQueryDto): Promise<[Product[], number]> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.repo
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.category', 'category')
      .leftJoinAndSelect('product.images', 'images')
      .where('product.active = :active', { active: true });

    if (query.search) {
      qb.andWhere(
        '(product.name ILIKE :search OR product.description ILIKE :search)',
        { search: `%${query.search}%` },
      );
    }

    if (query.categoryId) {
      qb.andWhere('category.id = :categoryId', {
        categoryId: query.categoryId,
      });
    }

    if (query.minPrice !== undefined) {
      qb.andWhere('product.price >= :minPrice', { minPrice: query.minPrice });
    }

    if (query.maxPrice !== undefined) {
      qb.andWhere('product.price <= :maxPrice', { maxPrice: query.maxPrice });
    }

    if (query.inStock === true) {
      qb.andWhere('product.stock > 0');
    }

    const sortMap: Record<
      SortBy,
      { field: string; direction: 'ASC' | 'DESC' }
    > = {
      [SortBy.PRICE_ASC]: { field: 'product.price', direction: 'ASC' },
      [SortBy.PRICE_DESC]: { field: 'product.price', direction: 'DESC' },
      [SortBy.NEWEST]: { field: 'product.createdAt', direction: 'DESC' },
      [SortBy.BEST_SELLING]: { field: 'product.createdAt', direction: 'DESC' },
    };

    const sort = sortMap[query.sortBy ?? SortBy.NEWEST];
    qb.orderBy(sort.field, sort.direction);

    const offset = (page - 1) * limit;
    qb.skip(offset).take(limit);

    return qb.getManyAndCount();
  }

  findById(id: string, withImages = false): Promise<Product | null> {
    if (withImages) {
      return this.repo.findOne({
        where: { id },
        relations: { images: true, category: true },
        order: { images: { order: 'ASC' } },
      });
    }
    return this.repo.findOneBy({ id });
  }

  findBySlug(slug: string, withImages = false): Promise<Product | null> {
    if (withImages) {
      return this.repo.findOne({
        where: { slug },
        relations: { images: true, category: true },
        order: { images: { order: 'ASC' } },
      });
    }
    return this.repo.findOneBy({ slug });
  }

  save(product: Product): Promise<Product> {
    return this.repo.save(product);
  }

  async delete(id: string): Promise<void> {
    await this.repo.delete(id);
  }
}
