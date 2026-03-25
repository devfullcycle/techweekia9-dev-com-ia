import { Test, TestingModule } from '@nestjs/testing';
import { PaginatedResult } from '../common/types/paginated-result.type.js';
import { ProductQueryDto } from './dto/product-query.dto.js';
import { Product } from './entities/product.entity.js';
import { StockStatus } from './enums/stock-status.enum.js';
import { ProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';

const mockService = () => ({
  findAll: jest.fn(),
  findOne: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  remove: jest.fn(),
  updateStock: jest.fn(),
  getStockStatus: jest.fn(),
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

describe('ProductsController', () => {
  let controller: ProductsController;
  let service: ReturnType<typeof mockService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProductsController],
      providers: [{ provide: ProductsService, useFactory: mockService }],
    }).compile();

    controller = module.get(ProductsController);
    service = module.get(ProductsService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findAll', () => {
    it('should return paginated result with stockStatus on each item', async () => {
      const product = makeProduct({ stock: 10 });
      const paginatedResult: PaginatedResult<Product> = {
        data: [product],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      };
      service.findAll.mockResolvedValue(paginatedResult);
      service.getStockStatus.mockReturnValue(StockStatus.IN_STOCK);

      const query = new ProductQueryDto();
      const result = await controller.findAll(query);

      expect(result.data[0].stockStatus).toBe(StockStatus.IN_STOCK);
      expect(service.getStockStatus).toHaveBeenCalledWith(product.stock);
    });

    it('should pass query params to service', async () => {
      const paginatedResult: PaginatedResult<Product> = {
        data: [],
        total: 0,
        page: 1,
        limit: 20,
        totalPages: 0,
      };
      service.findAll.mockResolvedValue(paginatedResult);
      service.getStockStatus.mockReturnValue(StockStatus.OUT_OF_STOCK);

      const query = new ProductQueryDto();
      query.search = 'camiseta';
      query.page = 2;
      query.limit = 10;

      await controller.findAll(query);

      expect(service.findAll).toHaveBeenCalledWith(query);
    });
  });

  describe('findOne', () => {
    it('should return product with stockStatus', async () => {
      const product = makeProduct({ stock: 3 });
      service.findOne.mockResolvedValue(product);
      service.getStockStatus.mockReturnValue(StockStatus.LOW_STOCK);

      const result = await controller.findOne('prod-uuid');

      expect(result.stockStatus).toBe(StockStatus.LOW_STOCK);
      expect(service.findOne).toHaveBeenCalledWith('prod-uuid');
    });

    it('should include stockStatus esgotado when stock is 0', async () => {
      const product = makeProduct({ stock: 0 });
      service.findOne.mockResolvedValue(product);
      service.getStockStatus.mockReturnValue(StockStatus.OUT_OF_STOCK);

      const result = await controller.findOne('produto-esgotado');

      expect(result.stockStatus).toBe(StockStatus.OUT_OF_STOCK);
    });
  });

  describe('create', () => {
    it('should delegate to service.create and return created product', async () => {
      const dto = {
        name: 'Produto Novo',
        price: 50,
        images: [{ url: 'https://example.com/img.jpg' }],
      };
      const created = makeProduct();
      service.create.mockResolvedValue(created);

      const result = await controller.create(dto as any);

      expect(result).toBe(created);
      expect(service.create).toHaveBeenCalledWith(dto);
    });
  });

  describe('update', () => {
    it('should delegate to service.update', async () => {
      const dto = { name: 'Produto Atualizado' };
      const updated = makeProduct({ name: 'Produto Atualizado' });
      service.update.mockResolvedValue(updated);

      const result = await controller.update('prod-uuid', dto as any);

      expect(result).toBe(updated);
      expect(service.update).toHaveBeenCalledWith('prod-uuid', dto);
    });
  });

  describe('remove', () => {
    it('should delegate to service.remove', async () => {
      service.remove.mockResolvedValue(undefined);

      await controller.remove('prod-uuid');

      expect(service.remove).toHaveBeenCalledWith('prod-uuid');
    });
  });

  describe('updateStock', () => {
    it('should delegate stock delta to service', async () => {
      const product = makeProduct({ stock: 15 });
      service.updateStock.mockResolvedValue(product);

      const result = await controller.updateStock('prod-uuid', { quantity: 5 });

      expect(result).toBe(product);
      expect(service.updateStock).toHaveBeenCalledWith('prod-uuid', {
        quantity: 5,
      });
    });
  });
});
