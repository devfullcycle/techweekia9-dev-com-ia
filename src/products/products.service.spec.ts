import { Test, TestingModule } from '@nestjs/testing';
import { CategoriesService } from '../categories/categories.service.js';
import { ConflictException } from '../common/exceptions/conflict.exception.js';
import { DomainValidationException } from '../common/exceptions/validation.exception.js';
import { NotFoundException } from '../common/exceptions/not-found.exception.js';
import { Category } from '../categories/entities/category.entity.js';
import { ProductQueryDto } from './dto/product-query.dto.js';
import { Product } from './entities/product.entity.js';
import { ProductImage } from './entities/product-image.entity.js';
import { StockStatus } from './enums/stock-status.enum.js';
import { ProductsRepository } from './products.repository.js';
import { ProductsService } from './products.service.js';

const mockProductsRepo = () => ({
  findWithFilters: jest.fn(),
  findById: jest.fn(),
  findBySlug: jest.fn(),
  save: jest.fn(),
  delete: jest.fn(),
});

const mockCategoriesService = () => ({
  findOne: jest.fn(),
});

function makeProduct(overrides: Partial<Product> = {}): Product {
  const product = new Product();
  Object.assign(product, {
    id: 'prod-uuid',
    name: 'Produto Teste',
    slug: 'produto-teste',
    description: null,
    price: 99.9,
    promotionalPrice: null,
    stock: 10,
    active: true,
    category: null,
    images: [],
    ...overrides,
  });
  return product;
}

describe('ProductsService', () => {
  let service: ProductsService;
  let repo: ReturnType<typeof mockProductsRepo>;
  let categoriesService: ReturnType<typeof mockCategoriesService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: ProductsRepository, useFactory: mockProductsRepo },
        { provide: CategoriesService, useFactory: mockCategoriesService },
      ],
    }).compile();

    service = module.get(ProductsService);
    repo = module.get(ProductsRepository);
    categoriesService = module.get(CategoriesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getStockStatus', () => {
    it('should return OUT_OF_STOCK when stock is 0', () => {
      expect(service.getStockStatus(0)).toBe(StockStatus.OUT_OF_STOCK);
    });

    it('should return OUT_OF_STOCK when stock is negative', () => {
      expect(service.getStockStatus(-1)).toBe(StockStatus.OUT_OF_STOCK);
    });

    it('should return LOW_STOCK when stock is 1', () => {
      expect(service.getStockStatus(1)).toBe(StockStatus.LOW_STOCK);
    });

    it('should return LOW_STOCK when stock is 5', () => {
      expect(service.getStockStatus(5)).toBe(StockStatus.LOW_STOCK);
    });

    it('should return IN_STOCK when stock is 6', () => {
      expect(service.getStockStatus(6)).toBe(StockStatus.IN_STOCK);
    });

    it('should return IN_STOCK when stock is 100', () => {
      expect(service.getStockStatus(100)).toBe(StockStatus.IN_STOCK);
    });
  });

  describe('findAll', () => {
    it('should return paginated result', async () => {
      const products = [makeProduct()];
      repo.findWithFilters.mockResolvedValue([products, 1]);
      const query = new ProductQueryDto();
      query.page = 1;
      query.limit = 20;

      const result = await service.findAll(query);

      expect(result.data).toBe(products);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(result.totalPages).toBe(1);
    });

    it('should calculate totalPages correctly', async () => {
      repo.findWithFilters.mockResolvedValue([[], 45]);
      const query = new ProductQueryDto();
      query.page = 1;
      query.limit = 20;

      const result = await service.findAll(query);

      expect(result.totalPages).toBe(3);
    });
  });

  describe('findOne', () => {
    it('should find product by UUID', async () => {
      const product = makeProduct({
        id: '550e8400-e29b-41d4-a716-446655440000',
      });
      repo.findById.mockResolvedValue(product);

      const result = await service.findOne(
        '550e8400-e29b-41d4-a716-446655440000',
      );

      expect(result).toBe(product);
      expect(repo.findById).toHaveBeenCalledWith(
        '550e8400-e29b-41d4-a716-446655440000',
        true,
      );
      expect(repo.findBySlug).not.toHaveBeenCalled();
    });

    it('should find product by slug when not a UUID', async () => {
      const product = makeProduct({ slug: 'camiseta-azul' });
      repo.findBySlug.mockResolvedValue(product);

      const result = await service.findOne('camiseta-azul');

      expect(result).toBe(product);
      expect(repo.findBySlug).toHaveBeenCalledWith('camiseta-azul', true);
      expect(repo.findById).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when product not found by UUID', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(
        service.findOne('550e8400-e29b-41d4-a716-446655440000'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when product not found by slug', async () => {
      repo.findBySlug.mockResolvedValue(null);

      await expect(service.findOne('produto-inexistente')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    const validDto = {
      name: 'Camiseta Azul',
      price: 49.9,
      images: [{ url: 'https://example.com/img.jpg', isPrimary: true }],
    };

    it('should throw DomainValidationException when images array is empty', async () => {
      await expect(service.create({ ...validDto, images: [] })).rejects.toThrow(
        DomainValidationException,
      );
    });

    it('should throw NotFoundException when categoryId does not exist', async () => {
      categoriesService.findOne.mockRejectedValue(
        new NotFoundException('Category', 'bad-id'),
      );

      await expect(
        service.create({ ...validDto, categoryId: 'bad-id' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when slug already exists', async () => {
      categoriesService.findOne.mockResolvedValue({} as Category);
      repo.findBySlug.mockResolvedValue(makeProduct());

      await expect(service.create(validDto)).rejects.toThrow(ConflictException);
    });

    it('should auto-assign isPrimary to first image when none is marked', async () => {
      repo.findBySlug.mockResolvedValue(null);
      repo.save.mockImplementation((p: Product) => Promise.resolve(p));

      await service.create({
        name: 'Calça Jeans',
        price: 120,
        images: [
          { url: 'https://example.com/a.jpg' },
          { url: 'https://example.com/b.jpg' },
        ],
      });

      const savedProduct = repo.save.mock.calls[0][0] as Product;
      expect(savedProduct.images[0].isPrimary).toBe(true);
      expect(savedProduct.images[1].isPrimary).toBe(false);
    });

    it('should respect isPrimary when explicitly provided', async () => {
      repo.findBySlug.mockResolvedValue(null);
      repo.save.mockImplementation((p: Product) => Promise.resolve(p));

      await service.create({
        name: 'Tênis Vermelho',
        price: 200,
        images: [
          { url: 'https://example.com/a.jpg', isPrimary: false },
          { url: 'https://example.com/b.jpg', isPrimary: true },
        ],
      });

      const savedProduct = repo.save.mock.calls[0][0] as Product;
      expect(savedProduct.images[0].isPrimary).toBe(false);
      expect(savedProduct.images[1].isPrimary).toBe(true);
    });

    it('should generate slug from name with diacritics', async () => {
      repo.findBySlug.mockResolvedValue(null);
      repo.save.mockImplementation((p: Product) => Promise.resolve(p));

      await service.create({
        name: 'Câmera Fotográfica',
        price: 1500,
        images: [{ url: 'https://example.com/img.jpg' }],
      });

      expect(repo.findBySlug).toHaveBeenCalledWith('camera-fotografica');
    });

    it('should save product with category when categoryId is provided', async () => {
      const category = { id: 'cat-id', name: 'Eletrônicos' } as Category;
      categoriesService.findOne.mockResolvedValue(category);
      repo.findBySlug.mockResolvedValue(null);
      repo.save.mockImplementation((p: Product) => Promise.resolve(p));

      await service.create({ ...validDto, categoryId: 'cat-id' });

      const savedProduct = repo.save.mock.calls[0][0] as Product;
      expect(savedProduct.category).toBe(category);
    });
  });

  describe('update', () => {
    it('should throw NotFoundException when product not found', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(
        service.update('non-existent', { name: 'X' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when new name slug conflicts', async () => {
      repo.findById.mockResolvedValue(makeProduct({ id: 'id1' }));
      repo.findBySlug.mockResolvedValue(
        makeProduct({ id: 'id2', slug: 'outro-produto' }),
      );

      await expect(
        service.update('id1', { name: 'Outro Produto' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should regenerate slug when name changes', async () => {
      const product = makeProduct({
        id: 'id1',
        name: 'Produto Antigo',
        slug: 'produto-antigo',
      });
      repo.findById.mockResolvedValue(product);
      repo.findBySlug.mockResolvedValue(null);
      repo.save.mockImplementation((p: Product) => Promise.resolve(p));

      await service.update('id1', { name: 'Produto Novo' });

      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ slug: 'produto-novo' }),
      );
    });
  });

  describe('remove', () => {
    it('should throw NotFoundException when product not found', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.remove('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should delete product when found', async () => {
      repo.findById.mockResolvedValue(makeProduct());
      repo.delete.mockResolvedValue(undefined);

      await service.remove('prod-uuid');

      expect(repo.delete).toHaveBeenCalledWith('prod-uuid');
    });
  });

  describe('updateStock', () => {
    it('should throw NotFoundException when product not found', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(
        service.updateStock('non-existent', { quantity: 5 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw DomainValidationException when delta would make stock negative', async () => {
      repo.findById.mockResolvedValue(makeProduct({ stock: 3 }));

      await expect(
        service.updateStock('prod-uuid', { quantity: -5 }),
      ).rejects.toThrow(DomainValidationException);
    });

    it('should allow delta that brings stock to exactly 0', async () => {
      const product = makeProduct({ stock: 3 });
      repo.findById.mockResolvedValue(product);
      repo.save.mockImplementation((p: Product) => Promise.resolve(p));

      await service.updateStock('prod-uuid', { quantity: -3 });

      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ stock: 0 }),
      );
    });

    it('should add stock with positive delta', async () => {
      const product = makeProduct({ stock: 10 });
      repo.findById.mockResolvedValue(product);
      repo.save.mockImplementation((p: Product) => Promise.resolve(p));

      await service.updateStock('prod-uuid', { quantity: 5 });

      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ stock: 15 }),
      );
    });
  });
});
