import { Test, TestingModule } from '@nestjs/testing';
import { ValidateDiscountCodeUseCase } from './validate-discount-code.use-case';
import { IDiscountCodeRepository } from '../../domain/ports/discount-code.repository.port';
import { DISCOUNT_CODE_REPOSITORY, DiscountCode } from '../../domain/entities/discount-code.entity';
import { Result } from 'src/shared/results';

describe('ValidateDiscountCodeUseCase', () => {
  let useCase: ValidateDiscountCodeUseCase;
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
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ValidateDiscountCodeUseCase,
        {
          provide: DISCOUNT_CODE_REPOSITORY,
          useValue: mockRepository,
        },
      ],
    }).compile();

    useCase = module.get<ValidateDiscountCodeUseCase>(ValidateDiscountCodeUseCase);
    repository = module.get(DISCOUNT_CODE_REPOSITORY);
  });

  it('should be defined', () => {
    expect(useCase).toBeDefined();
  });

  describe('execute', () => {
    it('should return valid=true when discount code exists', async () => {
      repository.findByCode.mockResolvedValue(Result.ok(mockDiscountCode));

      const result = await useCase.execute('WELCOME10');

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().valid).toBe(true);
      expect(result.getValue().discountCode).toBeDefined();
      expect(result.getValue().message).toBe('Discount code is valid');
    });

    it('should return the discount code entity when valid', async () => {
      repository.findByCode.mockResolvedValue(Result.ok(mockDiscountCode));

      const result = await useCase.execute('WELCOME10');

      const validationResult = result.getValue();
      expect(validationResult.discountCode?.code).toBe('WELCOME10');
      expect(validationResult.discountCode?.discountPercentage).toBe(10);
    });

    it('should return valid=false when discount code does not exist', async () => {
      repository.findByCode.mockResolvedValue(
        Result.fail(new Error('Discount code not found')),
      );

      const result = await useCase.execute('INVALID_CODE');

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().valid).toBe(false);
      expect(result.getValue().discountCode).toBeUndefined();
    });

    it('should return message "Discount code not found" when invalid', async () => {
      repository.findByCode.mockResolvedValue(
        Result.fail(new Error('Not found')),
      );

      const result = await useCase.execute('DOESNOTEXIST');

      expect(result.getValue().message).toBe('Discount code not found');
    });

    it('should call repository with the provided code', async () => {
      repository.findByCode.mockResolvedValue(
        Result.fail(new Error('Not found')),
      );

      await useCase.execute('TESTCODE');

      expect(repository.findByCode).toHaveBeenCalledWith('TESTCODE');
    });

    it('should return success Result (not failure) even when code is not found', async () => {
      repository.findByCode.mockResolvedValue(
        Result.fail(new Error('Not found')),
      );

      const result = await useCase.execute('NONEXISTENT');

      // The use case returns Result.ok with valid=false, NOT Result.fail
      expect(result.isSuccess).toBe(true);
      expect(result.isFailure).toBe(false);
    });

    it('should handle different percentage discount codes', async () => {
      const highDiscount = DiscountCode.create({
        id: 'id-2',
        code: 'PROMO50',
        discountPercentage: 50,
      });
      repository.findByCode.mockResolvedValue(Result.ok(highDiscount));

      const result = await useCase.execute('PROMO50');

      expect(result.getValue().discountCode?.discountPercentage).toBe(50);
    });
  });
});
