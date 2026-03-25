import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { cleanDatabase, createTestApp } from './helpers/create-app.helper.js';

describe('Categories (e2e)', () => {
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

  describe('GET /api/categories', () => {
    it('should return 200 with empty array when no categories exist', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/categories')
        .expect(200);
      expect(res.body).toEqual([]);
    });

    it('should return 200 with list of categories', async () => {
      await request(app.getHttpServer())
        .post('/api/categories')
        .send({ name: 'Eletrônicos' })
        .expect(201);

      const res = await request(app.getHttpServer())
        .get('/api/categories')
        .expect(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].name).toBe('Eletrônicos');
      expect(res.body[0].slug).toBe('eletronicos');
    });
  });

  describe('POST /api/categories', () => {
    it('should return 201 and create category with generated slug', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/categories')
        .send({ name: 'Casa e Jardim' })
        .expect(201);

      expect(res.body.name).toBe('Casa e Jardim');
      expect(res.body.slug).toBe('casa-e-jardim');
      expect(res.body.id).toBeDefined();
    });

    it('should return 400 when name is missing', async () => {
      await request(app.getHttpServer())
        .post('/api/categories')
        .send({})
        .expect(400);
    });

    it('should return 409 when slug conflicts', async () => {
      await request(app.getHttpServer())
        .post('/api/categories')
        .send({ name: 'Roupas' })
        .expect(201);

      await request(app.getHttpServer())
        .post('/api/categories')
        .send({ name: 'Roupas' })
        .expect(409);
    });
  });

  describe('GET /api/categories/:id', () => {
    it('should return 200 with category', async () => {
      const created = await request(app.getHttpServer())
        .post('/api/categories')
        .send({ name: 'Games' })
        .expect(201);

      const res = await request(app.getHttpServer())
        .get(`/api/categories/${created.body.id}`)
        .expect(200);

      expect(res.body.name).toBe('Games');
    });

    it('should return 404 when id does not exist', async () => {
      await request(app.getHttpServer())
        .get('/api/categories/00000000-0000-0000-0000-000000000000')
        .expect(404);
    });
  });

  describe('PATCH /api/categories/:id', () => {
    it('should return 200 with updated category', async () => {
      const created = await request(app.getHttpServer())
        .post('/api/categories')
        .send({ name: 'Esportes' })
        .expect(201);

      const res = await request(app.getHttpServer())
        .patch(`/api/categories/${created.body.id}`)
        .send({ name: 'Esportes e Lazer' })
        .expect(200);

      expect(res.body.name).toBe('Esportes e Lazer');
      expect(res.body.slug).toBe('esportes-e-lazer');
    });

    it('should return 404 when id does not exist', async () => {
      await request(app.getHttpServer())
        .patch('/api/categories/00000000-0000-0000-0000-000000000000')
        .send({ name: 'X' })
        .expect(404);
    });
  });

  describe('DELETE /api/categories/:id', () => {
    it('should return 204 and remove category', async () => {
      const created = await request(app.getHttpServer())
        .post('/api/categories')
        .send({ name: 'Descartável' })
        .expect(201);

      await request(app.getHttpServer())
        .delete(`/api/categories/${created.body.id}`)
        .expect(204);

      await request(app.getHttpServer())
        .get(`/api/categories/${created.body.id}`)
        .expect(404);
    });

    it('should return 404 when id does not exist', async () => {
      await request(app.getHttpServer())
        .delete('/api/categories/00000000-0000-0000-0000-000000000000')
        .expect(404);
    });
  });
});
