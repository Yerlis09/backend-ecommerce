import { Test, TestingModule } from '@nestjs/testing';
import { GetAllDiscountCodesUseCase } from './get-all-discount-codes.use-case';
import { IDiscountCodeRepository } from '../../domain/ports/discount-code.repository.port';
import { DISCOUNT_CODE_REPOSITORY, DiscountCode } from '../../domain/entities/discount-code.entity';
import { Result } from 'src/shared/results';

describe('GetAllDiscountCodesUseCase', () => {
  let useCase: GetAllDiscountCodesUseCase;
  let repository: jest.Mocked<IDiscountCodeRepository>;

  const mockDate = new Date('2024-01-01T00:00:00Z');

  const mockDiscountCodes: DiscountCode[] = [
    DiscountCode.create({ id: 'id-1', code: 'WELCOME10', discountPercentage: 10, createdAt: mockDate, updatedAt: mockDate }),
    DiscountCode.create({ id: 'id-2', code: 'SUMMER20', discountPercentage: 20, createdAt: mockDate, updatedAt: mockDate }),
    DiscountCode.create({ id: 'id-3', code: 'PROMO50', discountPercentage: 50, createdAt: mockDate, updatedAt: mockDate }),
  ];

  beforeEach(async () => {
    const mockRepository: Partial<jest.Mocked<IDiscountCodeRepository>> = {
      findAll: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetAllDiscountCodesUseCase,
        {
          provide: DISCOUNT_CODE_REPOSITORY,
          useValue: mockRepository,
        },
      ],
    }).compile();

    useCase = module.get<GetAllDiscountCodesUseCase>(GetAllDiscountCodesUseCase);
    repository = module.get(DISCOUNT_CODE_REPOSITORY);
  });

  it('should be defined', () => {
    expect(useCase).toBeDefined();
  });

  describe('execute', () => {
    it('should return all discount codes successfully', async () => {
      repository.findAll.mockResolvedValue(Result.ok(mockDiscountCodes));

      const result = await useCase.execute();

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(3);
      expect(repository.findAll).toHaveBeenCalledTimes(1);
    });

    it('should return empty array when no discount codes exist', async () => {
      repository.findAll.mockResolvedValue(Result.ok([]));

      const result = await useCase.execute();

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(0);
    });

    it('should return failure when repository throws an error', async () => {
      repository.findAll.mockResolvedValue(
        Result.fail(new Error('Database connection failed')),
      );

      const result = await useCase.execute();

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toBe('Database connection failed');
    });

    it('should return codes with correct properties', async () => {
      repository.findAll.mockResolvedValue(Result.ok(mockDiscountCodes));

      const result = await useCase.execute();

      const codes = result.getValue();
      expect(codes[0].code).toBe('WELCOME10');
      expect(codes[1].code).toBe('SUMMER20');
      expect(codes[2].discountPercentage).toBe(50);
    });

    it('should call repository findAll without arguments', async () => {
      repository.findAll.mockResolvedValue(Result.ok([]));

      await useCase.execute();

      expect(repository.findAll).toHaveBeenCalledWith();
    });
  });
});
