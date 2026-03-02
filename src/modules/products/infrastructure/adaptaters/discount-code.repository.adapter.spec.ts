import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DiscountCodeRepositoryAdapter } from './discount-code.repository.adapter';
import { DiscountCodeSchema } from '../persistence/discount-code.schema';
import { DiscountCode } from '../../domain/entities/discount-code.entity';

describe('DiscountCodeRepositoryAdapter', () => {
  let adapter: DiscountCodeRepositoryAdapter;
  let repository: jest.Mocked<Repository<DiscountCodeSchema>>;

  const mockDate = new Date('2024-01-01T00:00:00Z');

  const mockSchema: DiscountCodeSchema = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    code: 'WELCOME10',
    discountPercentage: 10,
    createdAt: mockDate,
    updatedAt: mockDate,
  };

  const mockDiscountCode = DiscountCode.create({
    id: mockSchema.id,
    code: 'WELCOME10',
    discountPercentage: 10,
    createdAt: mockDate,
    updatedAt: mockDate,
  });

  beforeEach(async () => {
    const mockRepository = {
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
      delete: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DiscountCodeRepositoryAdapter,
        {
          provide: getRepositoryToken(DiscountCodeSchema),
          useValue: mockRepository,
        },
      ],
    }).compile();

    adapter = module.get<DiscountCodeRepositoryAdapter>(DiscountCodeRepositoryAdapter);
    repository = module.get(getRepositoryToken(DiscountCodeSchema));
  });

  it('should be defined', () => {
    expect(adapter).toBeDefined();
  });

  describe('create', () => {
    it('should create a discount code successfully', async () => {
      repository.save.mockResolvedValue(mockSchema);

      const result = await adapter.create(mockDiscountCode);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().code).toBe('WELCOME10');
      expect(repository.save).toHaveBeenCalled();
    });

    it('should return failure when save throws', async () => {
      repository.save.mockRejectedValue(new Error('DB error'));

      const result = await adapter.create(mockDiscountCode);

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('Failed to create discount code');
    });
  });

  describe('findById', () => {
    it('should find a discount code by id', async () => {
      repository.findOne.mockResolvedValue(mockSchema);

      const result = await adapter.findById(mockSchema.id);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().id).toBe(mockSchema.id);
      expect(repository.findOne).toHaveBeenCalledWith({ where: { id: mockSchema.id } });
    });

    it('should return failure when not found by id', async () => {
      repository.findOne.mockResolvedValue(null);

      const result = await adapter.findById('non-existent');

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('Discount code not found with id');
    });

    it('should return failure when findOne throws', async () => {
      repository.findOne.mockRejectedValue(new Error('DB error'));

      const result = await adapter.findById(mockSchema.id);

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('Failed to find discount code');
    });
  });

  describe('findByCode', () => {
    it('should find a discount code by code (case insensitive)', async () => {
      repository.findOne.mockResolvedValue(mockSchema);

      const result = await adapter.findByCode('welcome10');

      expect(result.isSuccess).toBe(true);
      expect(repository.findOne).toHaveBeenCalledWith({
        where: { code: 'WELCOME10' },
      });
    });

    it('should return failure when code does not exist', async () => {
      repository.findOne.mockResolvedValue(null);

      const result = await adapter.findByCode('INVALID');

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('Discount code not found');
    });

    it('should return failure when findOne throws', async () => {
      repository.findOne.mockRejectedValue(new Error('DB error'));

      const result = await adapter.findByCode('WELCOME10');

      expect(result.isFailure).toBe(true);
    });
  });

  describe('findAll', () => {
    it('should return all discount codes', async () => {
      repository.find.mockResolvedValue([mockSchema]);

      const result = await adapter.findAll();

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(1);
      expect(repository.find).toHaveBeenCalledWith({ order: { createdAt: 'DESC' } });
    });

    it('should return empty array when no codes exist', async () => {
      repository.find.mockResolvedValue([]);

      const result = await adapter.findAll();

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(0);
    });

    it('should return failure when find throws', async () => {
      repository.find.mockRejectedValue(new Error('DB error'));

      const result = await adapter.findAll();

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('Failed to retrieve discount codes');
    });
  });

  describe('update', () => {
    it('should update a discount code successfully', async () => {
      repository.save.mockResolvedValue(mockSchema);

      const result = await adapter.update(mockDiscountCode);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().id).toBe(mockSchema.id);
    });

    it('should return failure when save throws', async () => {
      repository.save.mockRejectedValue(new Error('DB error'));

      const result = await adapter.update(mockDiscountCode);

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('Failed to update discount code');
    });
  });

  describe('delete', () => {
    it('should delete a discount code successfully', async () => {
      repository.delete.mockResolvedValue({ affected: 1, raw: [] });

      const result = await adapter.delete(mockSchema.id);

      expect(result.isSuccess).toBe(true);
      expect(repository.delete).toHaveBeenCalledWith(mockSchema.id);
    });

    it('should return failure when code not found for deletion', async () => {
      repository.delete.mockResolvedValue({ affected: 0, raw: [] });

      const result = await adapter.delete('non-existent');

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('Discount code not found with id');
    });

    it('should return failure when delete throws', async () => {
      repository.delete.mockRejectedValue(new Error('DB error'));

      const result = await adapter.delete(mockSchema.id);

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('Failed to delete discount code');
    });
  });
});
