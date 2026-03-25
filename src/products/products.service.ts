import { Injectable } from '@nestjs/common';
import { CategoriesService } from '../categories/categories.service.js';
import { ConflictException } from '../common/exceptions/conflict.exception.js';
import { DomainValidationException } from '../common/exceptions/validation.exception.js';
import { NotFoundException } from '../common/exceptions/not-found.exception.js';
import { PaginatedResult } from '../common/types/paginated-result.type.js';
import {
  CreateProductDto,
  CreateProductImageDto,
} from './dto/create-product.dto.js';
import { ProductQueryDto } from './dto/product-query.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { UpdateStockDto } from './dto/update-stock.dto.js';
import { ProductImage } from './entities/product-image.entity.js';
import { Product } from './entities/product.entity.js';
import { SortBy } from './enums/sort-by.enum.js';
import { StockStatus } from './enums/stock-status.enum.js';
import { ProductsRepository } from './products.repository.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class ProductsService {
  constructor(
    private readonly productsRepo: ProductsRepository,
    private readonly categoriesService: CategoriesService,
  ) {}

  async findAll(query: ProductQueryDto): Promise<PaginatedResult<Product>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const [data, total] = await this.productsRepo.findWithFilters(query);

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(idOrSlug: string): Promise<Product> {
    const isUuid = UUID_REGEX.test(idOrSlug);
    const product = isUuid
      ? await this.productsRepo.findById(idOrSlug, true)
      : await this.productsRepo.findBySlug(idOrSlug, true);

    if (!product) throw new NotFoundException('Product', idOrSlug);
    return product;
  }

  async create(dto: CreateProductDto): Promise<Product> {
    if (!dto.images || dto.images.length === 0) {
      throw new DomainValidationException(
        'Product must have at least one image',
      );
    }

    if (dto.categoryId) {
      await this.categoriesService.findOne(dto.categoryId);
    }

    const slug = this.generateSlug(dto.name);
    const existing = await this.productsRepo.findBySlug(slug);
    if (existing) {
      throw new ConflictException(`Product with slug '${slug}' already exists`);
    }

    const product = new Product();
    product.name = dto.name;
    product.slug = slug;
    product.description = dto.description ?? null;
    product.price = dto.price;
    product.promotionalPrice = dto.promotionalPrice ?? null;
    product.stock = dto.stock ?? 0;
    product.active = dto.active ?? true;

    if (dto.categoryId) {
      const category = await this.categoriesService.findOne(dto.categoryId);
      product.category = category;
    } else {
      product.category = null;
    }

    product.images = this.buildImages(dto.images);

    return this.productsRepo.save(product);
  }

  async update(id: string, dto: UpdateProductDto): Promise<Product> {
    const product = await this.productsRepo.findById(id, true);
    if (!product) throw new NotFoundException('Product', id);

    if (dto.name !== undefined && dto.name !== product.name) {
      const newSlug = this.generateSlug(dto.name);
      const existing = await this.productsRepo.findBySlug(newSlug);
      if (existing && existing.id !== id) {
        throw new ConflictException(
          `Product with slug '${newSlug}' already exists`,
        );
      }
      product.name = dto.name;
      product.slug = newSlug;
    }

    if (dto.description !== undefined) product.description = dto.description;
    if (dto.price !== undefined) product.price = dto.price;
    if (dto.promotionalPrice !== undefined)
      product.promotionalPrice = dto.promotionalPrice;
    if (dto.active !== undefined) product.active = dto.active;

    if (dto.categoryId !== undefined) {
      if (dto.categoryId === null) {
        product.category = null;
      } else {
        product.category = await this.categoriesService.findOne(dto.categoryId);
      }
    }

    if (dto.images !== undefined) {
      product.images = this.buildImages(dto.images);
    }

    return this.productsRepo.save(product);
  }

  async remove(id: string): Promise<void> {
    const product = await this.productsRepo.findById(id);
    if (!product) throw new NotFoundException('Product', id);
    await this.productsRepo.delete(id);
  }

  async updateStock(id: string, dto: UpdateStockDto): Promise<Product> {
    const product = await this.productsRepo.findById(id);
    if (!product) throw new NotFoundException('Product', id);

    const newStock = product.stock + dto.quantity;
    if (newStock < 0) {
      throw new DomainValidationException(
        `Insufficient stock: current=${product.stock}, delta=${dto.quantity}`,
      );
    }

    product.stock = newStock;
    return this.productsRepo.save(product);
  }

  getStockStatus(stock: number): StockStatus {
    if (stock <= 0) return StockStatus.OUT_OF_STOCK;
    if (stock <= 5) return StockStatus.LOW_STOCK;
    return StockStatus.IN_STOCK;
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

  private buildImages(imageDtos: CreateProductImageDto[]): ProductImage[] {
    const hasPrimary = imageDtos.some((img) => img.isPrimary);
    return imageDtos.map((dto, index) => {
      const image = new ProductImage();
      image.url = dto.url;
      image.order = dto.order ?? index;
      image.isPrimary = hasPrimary ? (dto.isPrimary ?? false) : index === 0;
      return image;
    });
  }

  // Expose enum values for potential use by other modules
  static readonly SortBy = SortBy;
}
