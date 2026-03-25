import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { CategoriesModule } from '../categories/categories.module.js';
import { Category } from '../categories/entities/category.entity.js';
import { DomainValidationException } from '../common/exceptions/validation.exception.js';
import { NotFoundException } from '../common/exceptions/not-found.exception.js';
import { UnauthorizedException } from '../common/exceptions/unauthorized.exception.js';
import { ProductImage } from '../products/entities/product-image.entity.js';
import { Product } from '../products/entities/product.entity.js';
import { ProductsModule } from '../products/products.module.js';
import { CartRepository } from './cart.repository.js';
import { CartService } from './cart.service.js';
import { CartItem } from './entities/cart-item.entity.js';
import { Cart } from './entities/cart.entity.js';

const DB_CONFIG = {
  type: 'postgres' as const,
  host: process.env.DB_HOST ?? 'db',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USER ?? 'fullcycle',
  password: process.env.DB_PASS ?? 'fullcycle',
  database: process.env.DB_NAME ?? 'fullcycle',
  synchronize: true,
};

const USER_1 = '00000000-0000-0000-0000-000000000001';
const USER_2 = '00000000-0000-0000-0000-000000000002';
const NON_EXISTENT_UUID = '00000000-0000-0000-0000-999999999999';

describe('CartService (integration)', () => {
  let service: CartService;
  let dataSource: DataSource;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          ...DB_CONFIG,
          entities: [Cart, CartItem, Product, ProductImage, Category],
        }),
        TypeOrmModule.forFeature([Cart, CartItem]),
        ProductsModule,
        CategoriesModule,
      ],
      providers: [CartService, CartRepository],
    }).compile();

    service = module.get(CartService);
    dataSource = module.get(DataSource);
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  beforeEach(async () => {
    await dataSource.query('DELETE FROM cart_items');
    await dataSource.query('DELETE FROM carts');
    await dataSource.query('DELETE FROM product_images');
    await dataSource.query('DELETE FROM products');
    await dataSource.query('DELETE FROM categories');
  });

  async function seedProduct(
    overrides: Partial<{
      name: string;
      price: number;
      promotionalPrice: number | null;
      stock: number;
      active: boolean;
    }> = {},
  ): Promise<Product> {
    const repo = dataSource.getRepository(Product);
    const imgRepo = dataSource.getRepository(ProductImage);

    const product = repo.create({
      name: overrides.name ?? 'Produto Teste',
      slug: (overrides.name ?? 'Produto Teste')
        .toLowerCase()
        .replace(/\s+/g, '-'),
      description: null,
      price: overrides.price ?? 99.9,
      promotionalPrice: overrides.promotionalPrice ?? null,
      stock: overrides.stock ?? 10,
      active: overrides.active ?? true,
      category: null,
    });
    const saved = await repo.save(product);

    const img = imgRepo.create({
      url: 'https://example.com/img.jpg',
      isPrimary: true,
      order: 0,
      product: saved,
    });
    await imgRepo.save(img);

    return repo.findOneOrFail({ where: { id: saved.id } });
  }

  describe('full cart lifecycle', () => {
    it('should add item to anonymous cart via sessionId', async () => {
      const product = await seedProduct({ price: 50, stock: 10 });

      const result = await service.addItem(
        { productId: product.id, quantity: 2 },
        undefined,
        'test-session',
      );

      expect(result.items).toHaveLength(1);
      expect(result.items[0].productId).toBe(product.id);
      expect(result.items[0].quantity).toBe(2);
      expect(result.items[0].unitPrice).toBe(50);
      expect(result.total).toBe(100);
    });

    it('should add item to authenticated cart via userId', async () => {
      const product = await seedProduct({ price: 100, stock: 5 });

      const result = await service.addItem(
        { productId: product.id, quantity: 3 },
        USER_1,
      );

      expect(result.items).toHaveLength(1);
      expect(result.items[0].quantity).toBe(3);
      expect(result.total).toBe(300);
    });

    it('should increment quantity when same product added twice', async () => {
      const product = await seedProduct({ price: 20, stock: 10 });

      await service.addItem({ productId: product.id, quantity: 2 }, USER_1);
      const result = await service.addItem(
        { productId: product.id, quantity: 3 },
        USER_1,
      );

      expect(result.items).toHaveLength(1);
      expect(result.items[0].quantity).toBe(5);
    });

    it('should update item quantity', async () => {
      const product = await seedProduct({ stock: 10 });
      await service.addItem({ productId: product.id, quantity: 2 }, USER_1);
      const cart = await service.getCart(USER_1);
      const itemId = cart.items[0].id;

      const result = await service.updateItem(itemId, { quantity: 7 }, USER_1);

      expect(result.items[0].quantity).toBe(7);
    });

    it('should remove a specific item', async () => {
      const product = await seedProduct({ stock: 10 });
      await service.addItem({ productId: product.id, quantity: 2 }, USER_1);
      const cart = await service.getCart(USER_1);
      const itemId = cart.items[0].id;

      await service.removeItem(itemId, USER_1);

      const updatedCart = await service.getCart(USER_1);
      expect(updatedCart.items).toHaveLength(0);
    });

    it('should clear all items from cart', async () => {
      const p1 = await seedProduct({ name: 'Produto A', stock: 10 });
      const p2 = await seedProduct({ name: 'Produto B', stock: 10 });
      await service.addItem({ productId: p1.id, quantity: 1 }, USER_1);
      await service.addItem({ productId: p2.id, quantity: 2 }, USER_1);

      await service.clearCart(USER_1);

      const cart = await service.getCart(USER_1);
      expect(cart.items).toHaveLength(0);
    });

    it('should report hasStockIssue when product stock is below item quantity', async () => {
      const product = await seedProduct({ stock: 10 });
      await service.addItem({ productId: product.id, quantity: 8 }, USER_1);

      // Manually reduce stock below item quantity
      await dataSource.getRepository(Product).update(product.id, { stock: 3 });

      const cart = await service.getCart(USER_1);
      expect(cart.items[0].hasStockIssue).toBe(true);
    });

    it('should use promotionalPrice as unitPrice snapshot', async () => {
      const product = await seedProduct({
        price: 100,
        promotionalPrice: 70,
        stock: 10,
      });

      const result = await service.addItem(
        { productId: product.id, quantity: 1 },
        USER_1,
      );

      expect(result.items[0].unitPrice).toBe(70);
    });
  });

  describe('validations', () => {
    it('should throw DomainValidationException for inactive product', async () => {
      const product = await seedProduct({ active: false });

      await expect(
        service.addItem({ productId: product.id, quantity: 1 }, USER_1),
      ).rejects.toThrow(DomainValidationException);
    });

    it('should throw DomainValidationException when quantity exceeds stock', async () => {
      const product = await seedProduct({ stock: 3 });

      await expect(
        service.addItem({ productId: product.id, quantity: 5 }, USER_1),
      ).rejects.toThrow(DomainValidationException);
    });

    it('should throw NotFoundException when updating non-existent item', async () => {
      await expect(
        service.updateItem(NON_EXISTENT_UUID, { quantity: 2 }, USER_1),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw UnauthorizedException when updating item from different cart', async () => {
      const product = await seedProduct({ stock: 10 });
      await service.addItem({ productId: product.id, quantity: 1 }, USER_1);
      const cart = await service.getCart(USER_1);
      const itemId = cart.items[0].id;

      await expect(
        service.updateItem(itemId, { quantity: 2 }, USER_2),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('mergeCart', () => {
    it('should merge anon cart items into auth cart', async () => {
      const product = await seedProduct({ stock: 10 });

      await service.addItem(
        { productId: product.id, quantity: 2 },
        undefined,
        'anon-session',
      );
      await service.addItem({ productId: product.id, quantity: 3 }, USER_1);

      const result = await service.mergeCart(USER_1, 'anon-session');

      expect(result.items).toHaveLength(1);
      expect(result.items[0].quantity).toBe(5); // 2 + 3
    });

    it('should move item from anon cart when product not in auth cart', async () => {
      const p1 = await seedProduct({ name: 'Produto A', stock: 10 });
      const p2 = await seedProduct({ name: 'Produto B', stock: 10 });

      await service.addItem(
        { productId: p1.id, quantity: 2 },
        undefined,
        'anon-session',
      );
      await service.addItem({ productId: p2.id, quantity: 1 }, USER_1);

      const result = await service.mergeCart(USER_1, 'anon-session');

      expect(result.items).toHaveLength(2);
    });

    it('should delete anon cart after merge', async () => {
      const product = await seedProduct({ stock: 10 });
      await service.addItem(
        { productId: product.id, quantity: 1 },
        undefined,
        'anon-session',
      );

      await service.mergeCart(USER_1, 'anon-session');

      const anonCart = await dataSource.getRepository(Cart).findOne({
        where: { sessionId: 'anon-session' },
      });
      expect(anonCart).toBeNull();
    });
  });
});
