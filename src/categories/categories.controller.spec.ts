import { Test, TestingModule } from '@nestjs/testing';
import { CategoriesController } from './categories.controller.js';
import { CategoriesService } from './categories.service.js';
import { Category } from './entities/category.entity.js';

const mockService = () => ({
  findAll: jest.fn(),
  findOne: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  remove: jest.fn(),
});

describe('CategoriesController', () => {
  let controller: CategoriesController;
  let service: ReturnType<typeof mockService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CategoriesController],
      providers: [{ provide: CategoriesService, useFactory: mockService }],
    }).compile();

    controller = module.get(CategoriesController);
    service = module.get(CategoriesService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findAll', () => {
    it('should delegate to service.findAll and return result', async () => {
      const categories = [{ id: '1', name: 'Eletrônicos' }] as Category[];
      service.findAll.mockResolvedValue(categories);

      const result = await controller.findAll();

      expect(result).toBe(categories);
      expect(service.findAll).toHaveBeenCalledTimes(1);
    });
  });

  describe('findOne', () => {
    it('should delegate to service.findOne with correct id', async () => {
      const category = { id: 'uuid1', name: 'Games' } as Category;
      service.findOne.mockResolvedValue(category);

      const result = await controller.findOne('uuid1');

      expect(result).toBe(category);
      expect(service.findOne).toHaveBeenCalledWith('uuid1');
    });
  });

  describe('create', () => {
    it('should delegate to service.create and return created category', async () => {
      const dto = { name: 'Beleza' };
      const created = {
        id: 'uuid2',
        name: 'Beleza',
        slug: 'beleza',
        order: 0,
      } as Category;
      service.create.mockResolvedValue(created);

      const result = await controller.create(dto);

      expect(result).toBe(created);
      expect(service.create).toHaveBeenCalledWith(dto);
    });
  });

  describe('update', () => {
    it('should delegate to service.update and return updated category', async () => {
      const dto = { name: 'Beleza & Saúde' };
      const updated = {
        id: 'uuid2',
        name: 'Beleza & Saúde',
        slug: 'beleza-saude',
        order: 0,
      } as Category;
      service.update.mockResolvedValue(updated);

      const result = await controller.update('uuid2', dto);

      expect(result).toBe(updated);
      expect(service.update).toHaveBeenCalledWith('uuid2', dto);
    });
  });

  describe('remove', () => {
    it('should delegate to service.remove', async () => {
      service.remove.mockResolvedValue(undefined);

      await controller.remove('uuid1');

      expect(service.remove).toHaveBeenCalledWith('uuid1');
    });
  });
});
