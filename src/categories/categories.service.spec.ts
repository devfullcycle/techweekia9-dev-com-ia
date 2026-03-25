import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException } from '../common/exceptions/conflict.exception.js';
import { NotFoundException } from '../common/exceptions/not-found.exception.js';
import { CategoriesRepository } from './categories.repository.js';
import { CategoriesService } from './categories.service.js';
import { Category } from './entities/category.entity.js';

const mockRepo = () => ({
  findAll: jest.fn(),
  findById: jest.fn(),
  findBySlug: jest.fn(),
  save: jest.fn(),
  delete: jest.fn(),
});

describe('CategoriesService', () => {
  let service: CategoriesService;
  let repo: ReturnType<typeof mockRepo>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CategoriesService,
        { provide: CategoriesRepository, useFactory: mockRepo },
      ],
    }).compile();

    service = module.get(CategoriesService);
    repo = module.get(CategoriesRepository);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return all categories from repo', async () => {
      const categories = [{ id: '1', name: 'Eletrônicos' }] as Category[];
      repo.findAll.mockResolvedValue(categories);

      const result = await service.findAll();

      expect(result).toBe(categories);
      expect(repo.findAll).toHaveBeenCalledTimes(1);
    });
  });

  describe('findOne', () => {
    it('should return the category when found', async () => {
      const category = { id: 'abc', name: 'Roupas' } as Category;
      repo.findById.mockResolvedValue(category);

      const result = await service.findOne('abc');

      expect(result).toBe(category);
    });

    it('should throw NotFoundException when category does not exist', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.findOne('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('should generate slug from name with diacritics', async () => {
      repo.findBySlug.mockResolvedValue(null);
      repo.save.mockImplementation((c: Category) =>
        Promise.resolve({ ...c, id: 'uuid' }),
      );

      await service.create({ name: 'Eletrônicos' });

      expect(repo.findBySlug).toHaveBeenCalledWith('eletronicos');
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ slug: 'eletronicos', name: 'Eletrônicos' }),
      );
    });

    it('should generate slug with hyphens for spaces', async () => {
      repo.findBySlug.mockResolvedValue(null);
      repo.save.mockImplementation((c: Category) =>
        Promise.resolve({ ...c, id: 'uuid' }),
      );

      await service.create({ name: 'Casa e Jardim' });

      expect(repo.findBySlug).toHaveBeenCalledWith('casa-e-jardim');
    });

    it('should throw ConflictException when slug already exists', async () => {
      repo.findBySlug.mockResolvedValue({
        id: 'other',
        slug: 'eletronicos',
      } as Category);

      await expect(service.create({ name: 'Eletrônicos' })).rejects.toThrow(
        ConflictException,
      );
    });

    it('should use default order 0 when not provided', async () => {
      repo.findBySlug.mockResolvedValue(null);
      repo.save.mockImplementation((c: Category) =>
        Promise.resolve({ ...c, id: 'uuid' }),
      );

      await service.create({ name: 'Games' });

      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ order: 0 }),
      );
    });

    it('should use provided order', async () => {
      repo.findBySlug.mockResolvedValue(null);
      repo.save.mockImplementation((c: Category) =>
        Promise.resolve({ ...c, id: 'uuid' }),
      );

      await service.create({ name: 'Games', order: 3 });

      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ order: 3 }),
      );
    });
  });

  describe('update', () => {
    it('should regenerate slug when name changes', async () => {
      const category = {
        id: 'id1',
        name: 'Roupas',
        slug: 'roupas',
        order: 0,
      } as Category;
      repo.findById.mockResolvedValue(category);
      repo.findBySlug.mockResolvedValue(null);
      repo.save.mockImplementation((c: Category) => Promise.resolve(c));

      await service.update('id1', { name: 'Roupas e Calçados' });

      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ slug: 'roupas-e-calcados' }),
      );
    });

    it('should not regenerate slug when only order changes', async () => {
      const category = {
        id: 'id1',
        name: 'Roupas',
        slug: 'roupas',
        order: 0,
      } as Category;
      repo.findById.mockResolvedValue(category);
      repo.save.mockImplementation((c: Category) => Promise.resolve(c));

      await service.update('id1', { order: 5 });

      expect(repo.findBySlug).not.toHaveBeenCalled();
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ slug: 'roupas', order: 5 }),
      );
    });

    it('should throw ConflictException when new name slug conflicts with another category', async () => {
      const category = {
        id: 'id1',
        name: 'Roupas',
        slug: 'roupas',
        order: 0,
      } as Category;
      repo.findById.mockResolvedValue(category);
      repo.findBySlug.mockResolvedValue({
        id: 'id2',
        slug: 'calcados',
      } as Category);

      await expect(service.update('id1', { name: 'Calçados' })).rejects.toThrow(
        ConflictException,
      );
    });

    it('should throw NotFoundException when category does not exist', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(
        service.update('non-existent', { name: 'X' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('should delete the category when found', async () => {
      repo.findById.mockResolvedValue({ id: 'id1' } as Category);
      repo.delete.mockResolvedValue(undefined);

      await service.remove('id1');

      expect(repo.delete).toHaveBeenCalledWith('id1');
    });

    it('should throw NotFoundException when category does not exist', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.remove('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
