import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AmountsCalculatorService } from './amounts-calculator.service';
import { IDiscountCodeRepository } from '../../../products/domain/ports/discount-code.repository.port';
import { DISCOUNT_CODE_REPOSITORY, DiscountCode } from '../../../products/domain/entities/discount-code.entity';
import { Result } from 'src/shared/results';

describe('AmountsCalculatorService', () => {
  let service: AmountsCalculatorService;
  let discountCodeRepository: jest.Mocked<IDiscountCodeRepository>;
  let configService: jest.Mocked<ConfigService>;

  const mockDate = new Date('2024-01-01T00:00:00Z');

  const mockDiscountCode = DiscountCode.create({
    id: 'dc-id-123',
    code: 'SAVE10',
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
        AmountsCalculatorService,
        {
          provide: DISCOUNT_CODE_REPOSITORY,
          useValue: mockRepository,
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              if (key === 'app.baseFee') return 1000;
              if (key === 'app.deliveryFee') return 5000;
              return undefined;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<AmountsCalculatorService>(AmountsCalculatorService);
    discountCodeRepository = module.get(DISCOUNT_CODE_REPOSITORY);
    configService = module.get(ConfigService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('calculate', () => {
    it('should calculate amounts correctly without discount code', async () => {
      // productPrice + baseFee + deliveryFee = 200000 + 1000 + 5000 = 206000
      const result = await service.calculate(200000);

      expect(result.isSuccess).toBe(true);
      const amounts = result.getValue();
      expect(amounts.totalProductPriceInCents).toBe(200000);
      expect(amounts.baseFeeInCents).toBe(1000);
      expect(amounts.deliveryFeeInCents).toBe(5000);
      expect(amounts.discountAmountInCents).toBe(0);
      expect(amounts.totalAmountInCents).toBe(206000);
      expect(amounts.discountCodeId).toBeUndefined();
    });

    it('should apply discount code and reduce total', async () => {
      discountCodeRepository.findByCode.mockResolvedValue(Result.ok(mockDiscountCode));

      // productPrice=200000, 10% discount = 20000
      // total = 200000 + 1000 + 5000 - 20000 = 186000
      const result = await service.calculate(200000, 'SAVE10');

      expect(result.isSuccess).toBe(true);
      const amounts = result.getValue();
      expect(amounts.discountAmountInCents).toBe(20000);
      expect(amounts.totalAmountInCents).toBe(186000);
      expect(amounts.discountCodeId).toBe('dc-id-123');
    });

    it('should return failure when discount code is invalid', async () => {
      discountCodeRepository.findByCode.mockResolvedValue(
        Result.fail(new Error('Código no encontrado')),
      );

      const result = await service.calculate(200000, 'INVALID_CODE');

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('no válido');
    });

    it('should return failure when total is below Wompi minimum (150,000 cents)', async () => {
      // Very small product: 100 + 1000 + 5000 = 6100 < 150000
      const result = await service.calculate(100);

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('mínimo requerido por Wompi');
    });

    it('should return success when total equals minimum amount exactly', async () => {
      // 144000 + 1000 + 5000 = 150000 (exactly the minimum)
      const result = await service.calculate(144000);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().totalAmountInCents).toBe(150000);
    });

    it('should normalize discount code to uppercase before lookup', async () => {
      discountCodeRepository.findByCode.mockResolvedValue(Result.ok(mockDiscountCode));

      await service.calculate(200000, 'save10');

      expect(discountCodeRepository.findByCode).toHaveBeenCalledWith('SAVE10');
    });

    it('should not call repository when no discount code is provided', async () => {
      await service.calculate(200000);

      expect(discountCodeRepository.findByCode).not.toHaveBeenCalled();
    });
  });
});
