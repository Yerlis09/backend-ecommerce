import { Test, TestingModule } from '@nestjs/testing';
import { CreateDiscountCodeUseCase } from './create-discount-code.use-case';
import { IDiscountCodeRepository } from '../../domain/ports/discount-code.repository.port';
import { DISCOUNT_CODE_REPOSITORY, DiscountCode } from '../../domain/entities/discount-code.entity';
import { Result } from 'src/shared/results';
import { CreateDiscountCodeDto } from '../dtos/create-discount-code.dto';

describe('CreateDiscountCodeUseCase', () => {
  let useCase: CreateDiscountCodeUseCase;
  let repository: jest.Mocked<IDiscountCodeRepository>;

  const mockDate = new Date('2024-01-01T00:00:00Z');

  const mockDiscountCode = DiscountCode.create({
    id: '550e8400-e29b-41d4-a716-446655440000',
    code: 'WELCOME10',
    discountPercentage: 10,
    createdAt: mockDate,
    updatedAt: mockDate,
  });

  beforeEach(async () => {
    const mockRepository: Partial<jest.Mocked<IDiscountCodeRepository>> = {
      findByCode: jest.fn(),
      create: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateDiscountCodeUseCase,
        {
          provide: DISCOUNT_CODE_REPOSITORY,
          useValue: mockRepository,
        },
      ],
    }).compile();

    useCase = module.get<CreateDiscountCodeUseCase>(CreateDiscountCodeUseCase);
    repository = module.get(DISCOUNT_CODE_REPOSITORY);
  });

  it('should be defined', () => {
    expect(useCase).toBeDefined();
  });

  describe('execute', () => {
    const validDto: CreateDiscountCodeDto = {
      code: 'WELCOME10',
      discountPercentage: 10,
    };

    it('should create a discount code successfully', async () => {
      repository.findByCode.mockResolvedValue(Result.fail(new Error('Not found')));
      repository.create.mockResolvedValue(Result.ok(mockDiscountCode));

      const result = await useCase.execute(validDto);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().code).toBe('WELCOME10');
      expect(repository.findByCode).toHaveBeenCalledWith('WELCOME10');
      expect(repository.create).toHaveBeenCalled();
    });

    it('should fail when discount code already exists', async () => {
      repository.findByCode.mockResolvedValue(Result.ok(mockDiscountCode));

      const result = await useCase.execute(validDto);

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('already exists');
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('should fail when repository create returns failure', async () => {
      repository.findByCode.mockResolvedValue(Result.fail(new Error('Not found')));
      repository.create.mockResolvedValue(Result.fail(new Error('Database error')));

      const result = await useCase.execute(validDto);

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toBe('Database error');
    });

    it('should pass the dto code to the uniqueness check', async () => {
      repository.findByCode.mockResolvedValue(Result.fail(new Error('Not found')));
      repository.create.mockResolvedValue(Result.ok(mockDiscountCode));

      await useCase.execute({ code: 'SUMMER2024', discountPercentage: 20 });

      expect(repository.findByCode).toHaveBeenCalledWith('SUMMER2024');
    });

    it('should create entity with a uuid id', async () => {
      repository.findByCode.mockResolvedValue(Result.fail(new Error('Not found')));
      repository.create.mockImplementation(async (dc) => {
        expect(dc.id).toMatch(
          /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
        );
        return Result.ok(dc);
      });

      await useCase.execute(validDto);

      expect(repository.create).toHaveBeenCalledTimes(1);
    });

    it('should include the correct discountPercentage in the created entity', async () => {
      repository.findByCode.mockResolvedValue(Result.fail(new Error('Not found')));
      repository.create.mockImplementation(async (dc) => Result.ok(dc));

      const result = await useCase.execute({ code: 'FIFTY', discountPercentage: 50 });

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().discountPercentage).toBe(50);
    });
  });
});
