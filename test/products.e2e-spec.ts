import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { cleanDatabase, createTestApp } from './helpers/create-app.helper.js';

const IMAGE = { url: 'https://example.com/img.jpg' };

async function createCategory(
  app: INestApplication,
  name: string,
): Promise<{ id: string }> {
  const res = await request(app.getHttpServer())
    .post('/api/categories')
    .send({ name })
    .expect(201);
  return res.body;
}

async function createProduct(
  app: INestApplication,
  overrides: Record<string, unknown> = {},
): Promise<{ id: string; slug: string }> {
  const res = await request(app.getHttpServer())
    .post('/api/products')
    .send({
      name: 'Produto Padrão',
      price: 99.9,
      images: [IMAGE],
      ...overrides,
    })
    .expect(201);
  return res.body;
}

describe('Products (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await cleanDatabase(app);
  });

  describe('GET /api/products', () => {
    it('should return 200 with paginated result structure', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/products')
        .expect(200);

      expect(res.body).toMatchObject({
        data: expect.any(Array),
        total: expect.any(Number),
        page: expect.any(Number),
        limit: expect.any(Number),
        totalPages: expect.any(Number),
      });
    });

    it('should not return inactive products', async () => {
      await createProduct(app, { name: 'Ativo', active: true });
      await createProduct(app, { name: 'Inativo', active: false });

      const res = await request(app.getHttpServer())
        .get('/api/products')
        .expect(200);

      expect(res.body.total).toBe(1);
      expect(res.body.data[0].name).toBe('Ativo');
    });

    it('should filter by search query parameter', async () => {
      await createProduct(app, { name: 'Camiseta Azul' });
      await createProduct(app, { name: 'Calça Jeans' });

      const res = await request(app.getHttpServer())
        .get('/api/products?search=camiseta')
        .expect(200);

      expect(res.body.total).toBe(1);
      expect(res.body.data[0].name).toBe('Camiseta Azul');
    });

    it('should filter by categoryId', async () => {
      const cat = await createCategory(app, 'Eletrônicos');
      await createProduct(app, { name: 'Notebook', categoryId: cat.id });
      await createProduct(app, { name: 'Camiseta' });

      const res = await request(app.getHttpServer())
        .get(`/api/products?categoryId=${cat.id}`)
        .expect(200);

      expect(res.body.total).toBe(1);
      expect(res.body.data[0].name).toBe('Notebook');
    });

    it('should filter by minPrice and maxPrice', async () => {
      await createProduct(app, { name: 'Barato', price: 10 });
      await createProduct(app, { name: 'Médio', price: 100 });
      await createProduct(app, { name: 'Caro', price: 1000 });

      const res = await request(app.getHttpServer())
        .get('/api/products?minPrice=50&maxPrice=500')
        .expect(200);

      expect(res.body.total).toBe(1);
      expect(res.body.data[0].name).toBe('Médio');
    });

    it('should filter by inStock=true', async () => {
      await createProduct(app, { name: 'Em Estoque', stock: 10 });
      await createProduct(app, { name: 'Esgotado', stock: 0 });

      const res = await request(app.getHttpServer())
        .get('/api/products?inStock=true')
        .expect(200);

      expect(res.body.total).toBe(1);
      expect(res.body.data[0].name).toBe('Em Estoque');
    });

    it('should sort by price_asc', async () => {
      await createProduct(app, { name: 'B', price: 200 });
      await createProduct(app, { name: 'A', price: 50 });

      const res = await request(app.getHttpServer())
        .get('/api/products?sortBy=price_asc')
        .expect(200);

      expect(res.body.data[0].name).toBe('A');
      expect(res.body.data[1].name).toBe('B');
    });

    it('should paginate correctly with page and limit', async () => {
      for (let i = 1; i <= 5; i++) {
        await createProduct(app, { name: `Produto ${i}`, price: i * 10 });
      }

      const res = await request(app.getHttpServer())
        .get('/api/products?sortBy=price_asc&page=2&limit=2')
        .expect(200);

      expect(res.body.total).toBe(5);
      expect(res.body.data.length).toBe(2);
      expect(res.body.page).toBe(2);
      expect(res.body.totalPages).toBe(3);
    });

    it('should return 400 when limit exceeds 100', async () => {
      await request(app.getHttpServer())
        .get('/api/products?limit=101')
        .expect(400);
    });

    it('should include stockStatus on each item', async () => {
      await createProduct(app, { name: 'Produto', stock: 10 });

      const res = await request(app.getHttpServer())
        .get('/api/products')
        .expect(200);

      expect(res.body.data[0].stockStatus).toBeDefined();
    });
  });

  describe('GET /api/products/:idOrSlug', () => {
    it('should return 200 with full product detail including images and stockStatus', async () => {
      const created = await createProduct(app, {
        name: 'Produto Detalhe',
        stock: 10,
      });

      const res = await request(app.getHttpServer())
        .get(`/api/products/${created.id}`)
        .expect(200);

      expect(res.body.id).toBe(created.id);
      expect(res.body.images).toBeDefined();
      expect(res.body.stockStatus).toBeDefined();
    });

    it('should resolve by UUID', async () => {
      const created = await createProduct(app, { name: 'Por UUID' });

      const res = await request(app.getHttpServer())
        .get(`/api/products/${created.id}`)
        .expect(200);

      expect(res.body.name).toBe('Por UUID');
    });

    it('should resolve by slug', async () => {
      const created = await createProduct(app, { name: 'Por Slug' });

      const res = await request(app.getHttpServer())
        .get(`/api/products/${created.slug}`)
        .expect(200);

      expect(res.body.name).toBe('Por Slug');
    });

    it('should return 404 when product does not exist', async () => {
      await request(app.getHttpServer())
        .get('/api/products/00000000-0000-0000-0000-000000000000')
        .expect(404);
    });

    it('should include stockStatus "esgotado" when stock is 0', async () => {
      const created = await createProduct(app, {
        name: 'Sem Estoque',
        stock: 0,
      });

      const res = await request(app.getHttpServer())
        .get(`/api/products/${created.id}`)
        .expect(200);

      expect(res.body.stockStatus).toBe('esgotado');
    });

    it('should include stockStatus "poucas unidades" when stock is 1–5', async () => {
      const created = await createProduct(app, {
        name: 'Poucas Unidades',
        stock: 3,
      });

      const res = await request(app.getHttpServer())
        .get(`/api/products/${created.id}`)
        .expect(200);

      expect(res.body.stockStatus).toBe('poucas unidades');
    });

    it('should include stockStatus "em estoque" when stock > 5', async () => {
      const created = await createProduct(app, {
        name: 'Em Estoque',
        stock: 20,
      });

      const res = await request(app.getHttpServer())
        .get(`/api/products/${created.id}`)
        .expect(200);

      expect(res.body.stockStatus).toBe('em estoque');
    });
  });

  describe('POST /api/products', () => {
    it('should return 201 with created product', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/products')
        .send({ name: 'Produto Novo', price: 50, images: [IMAGE] })
        .expect(201);

      expect(res.body.id).toBeDefined();
      expect(res.body.name).toBe('Produto Novo');
    });

    it('should return 400 when images array is empty', async () => {
      await request(app.getHttpServer())
        .post('/api/products')
        .send({ name: 'Produto', price: 50, images: [] })
        .expect(400);
    });

    it('should return 400 when price is missing', async () => {
      await request(app.getHttpServer())
        .post('/api/products')
        .send({ name: 'Produto', images: [IMAGE] })
        .expect(400);
    });

    it('should return 404 when categoryId does not exist', async () => {
      await request(app.getHttpServer())
        .post('/api/products')
        .send({
          name: 'Produto',
          price: 50,
          images: [IMAGE],
          categoryId: '00000000-0000-0000-0000-000000000000',
        })
        .expect(404);
    });

    it('should auto-assign isPrimary to first image when none specified', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/products')
        .send({
          name: 'Produto Multi Imagem',
          price: 50,
          images: [
            { url: 'https://example.com/a.jpg' },
            { url: 'https://example.com/b.jpg' },
          ],
        })
        .expect(201);

      const detail = await request(app.getHttpServer())
        .get(`/api/products/${res.body.id}`)
        .expect(200);

      const primaryImages = detail.body.images.filter(
        (img: any) => img.isPrimary,
      );
      expect(primaryImages).toHaveLength(1);
      expect(primaryImages[0].url).toBe('https://example.com/a.jpg');
    });
  });

  describe('PATCH /api/products/:id/stock', () => {
    it('should return 200 with updated stock', async () => {
      const created = await createProduct(app, {
        name: 'Produto Estoque',
        stock: 10,
      });

      const res = await request(app.getHttpServer())
        .patch(`/api/products/${created.id}/stock`)
        .send({ quantity: 5 })
        .expect(200);

      expect(res.body.stock).toBe(15);
    });

    it('should return 422 when delta would make stock negative', async () => {
      const created = await createProduct(app, {
        name: 'Produto Limite',
        stock: 3,
      });

      await request(app.getHttpServer())
        .patch(`/api/products/${created.id}/stock`)
        .send({ quantity: -10 })
        .expect(422);
    });

    it('should return 404 when product does not exist', async () => {
      await request(app.getHttpServer())
        .patch('/api/products/00000000-0000-0000-0000-000000000000/stock')
        .send({ quantity: 5 })
        .expect(404);
    });
  });
});
