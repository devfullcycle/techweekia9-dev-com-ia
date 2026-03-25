import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { CategoriesModule } from '../categories/categories.module.js';
import { Category } from '../categories/entities/category.entity.js';
import { ProductQueryDto } from './dto/product-query.dto.js';
import { ProductImage } from './entities/product-image.entity.js';
import { Product } from './entities/product.entity.js';
import { SortBy } from './enums/sort-by.enum.js';
import { ProductsRepository } from './products.repository.js';
import { ProductsService } from './products.service.js';

const DB_CONFIG = {
  type: 'postgres' as const,
  host: process.env.DB_HOST ?? 'db',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USER ?? 'fullcycle',
  password: process.env.DB_PASS ?? 'fullcycle',
  database: process.env.DB_NAME ?? 'fullcycle',
  synchronize: true,
};

describe('ProductsService (integration)', () => {
  let service: ProductsService;
  let dataSource: DataSource;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          ...DB_CONFIG,
          entities: [Product, ProductImage, Category],
        }),
        TypeOrmModule.forFeature([Product, ProductImage]),
        CategoriesModule,
      ],
      providers: [ProductsService, ProductsRepository],
    }).compile();

    service = module.get(ProductsService);
    dataSource = module.get(DataSource);
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  beforeEach(async () => {
    // Clean in FK-safe order
    await dataSource.query('DELETE FROM product_images');
    await dataSource.query('DELETE FROM products');
    await dataSource.query('DELETE FROM categories');
  });

  async function seedCategory(name: string): Promise<Category> {
    const repo = dataSource.getRepository(Category);
    const cat = repo.create({
      name,
      slug: name.toLowerCase().replace(/\s/g, '-'),
      order: 0,
    });
    return repo.save(cat);
  }

  async function seedProduct(
    overrides: Partial<{
      name: string;
      price: number;
      stock: number;
      active: boolean;
      category: Category;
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
      promotionalPrice: null,
      stock: overrides.stock ?? 10,
      active: overrides.active ?? true,
      category: overrides.category ?? null,
    });
    const saved = await repo.save(product);

    const img = imgRepo.create({
      url: 'https://example.com/img.jpg',
      isPrimary: true,
      order: 0,
      product: saved,
    });
    await imgRepo.save(img);

    return repo.findOne({
      where: { id: saved.id },
      relations: { images: true },
    }) as Promise<Product>;
  }

  const baseQuery = (): ProductQueryDto => {
    const q = new ProductQueryDto();
    q.page = 1;
    q.limit = 20;
    return q;
  };

  describe('findAll', () => {
    it('should return only active products', async () => {
      await seedProduct({ name: 'Produto Ativo', active: true });
      await seedProduct({ name: 'Produto Inativo', active: false });

      const result = await service.findAll(baseQuery());

      expect(result.total).toBe(1);
      expect(result.data[0].name).toBe('Produto Ativo');
    });

    it('should filter by search (case-insensitive name match)', async () => {
      await seedProduct({ name: 'Camiseta Azul' });
      await seedProduct({ name: 'Calça Jeans' });

      const q = baseQuery();
      q.search = 'camiseta';
      const result = await service.findAll(q);

      expect(result.total).toBe(1);
      expect(result.data[0].name).toBe('Camiseta Azul');
    });

    it('should filter by categoryId', async () => {
      const cat = await seedCategory('Eletrônicos');
      await seedProduct({ name: 'Notebook', category: cat });
      await seedProduct({ name: 'Camiseta' });

      const q = baseQuery();
      q.categoryId = cat.id;
      const result = await service.findAll(q);

      expect(result.total).toBe(1);
      expect(result.data[0].name).toBe('Notebook');
    });

    it('should filter by minPrice', async () => {
      await seedProduct({ name: 'Barato', price: 10 });
      await seedProduct({ name: 'Caro', price: 500 });

      const q = baseQuery();
      q.minPrice = 100;
      const result = await service.findAll(q);

      expect(result.total).toBe(1);
      expect(result.data[0].name).toBe('Caro');
    });

    it('should filter by maxPrice', async () => {
      await seedProduct({ name: 'Barato', price: 10 });
      await seedProduct({ name: 'Caro', price: 500 });

      const q = baseQuery();
      q.maxPrice = 50;
      const result = await service.findAll(q);

      expect(result.total).toBe(1);
      expect(result.data[0].name).toBe('Barato');
    });

    it('should filter by price range (min and max)', async () => {
      await seedProduct({ name: 'Muito Barato', price: 5 });
      await seedProduct({ name: 'Médio', price: 100 });
      await seedProduct({ name: 'Muito Caro', price: 2000 });

      const q = baseQuery();
      q.minPrice = 50;
      q.maxPrice = 500;
      const result = await service.findAll(q);

      expect(result.total).toBe(1);
      expect(result.data[0].name).toBe('Médio');
    });

    it('should filter inStock=true to exclude out-of-stock products', async () => {
      await seedProduct({ name: 'Com Estoque', stock: 10 });
      await seedProduct({ name: 'Sem Estoque', stock: 0 });

      const q = baseQuery();
      q.inStock = true;
      const result = await service.findAll(q);

      expect(result.total).toBe(1);
      expect(result.data[0].name).toBe('Com Estoque');
    });

    it('should sort by price ascending', async () => {
      await seedProduct({ name: 'B', price: 200 });
      await seedProduct({ name: 'A', price: 50 });
      await seedProduct({ name: 'C', price: 100 });

      const q = baseQuery();
      q.sortBy = SortBy.PRICE_ASC;
      const result = await service.findAll(q);

      expect(result.data.map((p) => p.name)).toEqual(['A', 'C', 'B']);
    });

    it('should sort by price descending', async () => {
      await seedProduct({ name: 'B', price: 200 });
      await seedProduct({ name: 'A', price: 50 });
      await seedProduct({ name: 'C', price: 100 });

      const q = baseQuery();
      q.sortBy = SortBy.PRICE_DESC;
      const result = await service.findAll(q);

      expect(result.data.map((p) => p.name)).toEqual(['B', 'C', 'A']);
    });

    it('should paginate correctly', async () => {
      for (let i = 1; i <= 5; i++) {
        await seedProduct({ name: `Produto ${i}`, price: i * 10 });
      }

      const q = baseQuery();
      q.sortBy = SortBy.PRICE_ASC;
      q.page = 2;
      q.limit = 2;
      const result = await service.findAll(q);

      expect(result.total).toBe(5);
      expect(result.data.length).toBe(2);
      expect(result.page).toBe(2);
      expect(result.totalPages).toBe(3);
    });

    it('should return correct pagination metadata for page 1', async () => {
      for (let i = 0; i < 3; i++) {
        await seedProduct({ name: `Produto ${i}` });
      }

      const q = baseQuery();
      q.page = 1;
      q.limit = 2;
      const result = await service.findAll(q);

      expect(result.total).toBe(3);
      expect(result.data.length).toBe(2);
      expect(result.totalPages).toBe(2);
    });

    it('should combine search + category + price filters', async () => {
      const cat = await seedCategory('Roupas');
      await seedProduct({ name: 'Camiseta Branca', price: 50, category: cat });
      await seedProduct({ name: 'Camiseta Preta', price: 200, category: cat });
      await seedProduct({ name: 'Calça Jeans', price: 80, category: cat });

      const q = baseQuery();
      q.search = 'camiseta';
      q.categoryId = cat.id;
      q.maxPrice = 100;
      const result = await service.findAll(q);

      expect(result.total).toBe(1);
      expect(result.data[0].name).toBe('Camiseta Branca');
    });
  });
});
