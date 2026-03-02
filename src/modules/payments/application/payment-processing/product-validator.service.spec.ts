import { Test, TestingModule } from '@nestjs/testing';
import { ProductValidatorService } from './product-validator.service';
import { GetProductByIdUseCase } from '../../../products/application/use-cases/get-product-by-id.use-case';
import { Product } from '../../../products/domain/entities/product.entity';
import { Result } from 'src/shared/results';
import { ProductItemDto } from '../dtos/create-payment.dto';

describe('ProductValidatorService', () => {
  let service: ProductValidatorService;
  let getProductByIdUseCase: jest.Mocked<GetProductByIdUseCase>;

  const mockDate = new Date('2024-01-01T00:00:00Z');

  const mockProduct = new Product(
    'prod-1',
    'Laptop X',
    'Una laptop muy buena',
    'https://img.com/laptop.jpg',
    null,
    1500000,
    10,
    'Electronics',
    null,
    mockDate,
    mockDate,
  );

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductValidatorService,
        {
          provide: GetProductByIdUseCase,
          useValue: { execute: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<ProductValidatorService>(ProductValidatorService);
    getProductByIdUseCase = module.get(GetProductByIdUseCase);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('validateAndCalculatePrice', () => {
    const validItem: ProductItemDto = { productId: 'prod-1', quantity: 2 };

    it('should validate products and calculate total price', async () => {
      getProductByIdUseCase.execute.mockResolvedValue(Result.ok(mockProduct));

      const result = await service.validateAndCalculatePrice([validItem]);

      expect(result.isSuccess).toBe(true);
      // 1500000 * 100 = 150000000 cents * 2 = 300000000
      expect(result.getValue().totalProductPriceInCents).toBe(300000000);
      expect(result.getValue().validatedProducts).toHaveLength(1);
    });

    it('should return failure when product is not found', async () => {
      getProductByIdUseCase.execute.mockResolvedValue(
        Result.fail(new Error('Producto no encontrado')),
      );

      const result = await service.validateAndCalculatePrice([validItem]);

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('Producto no encontrado');
    });

    it('should return failure when stock is insufficient', async () => {
      const lowStockProduct = new Product(
        'prod-1', 'Laptop X', 'desc', 'img.jpg',
        null, 1500000, 1, null, null, mockDate, mockDate,
      );
      getProductByIdUseCase.execute.mockResolvedValue(Result.ok(lowStockProduct));

      const result = await service.validateAndCalculatePrice([{ productId: 'prod-1', quantity: 5 }]);

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('Stock insuficiente');
    });

    it('should accumulate total for multiple products', async () => {
      const product2 = new Product(
        'prod-2', 'Mouse', 'desc', 'img.jpg',
        null, 50000, 20, null, null, mockDate, mockDate,
      );
      getProductByIdUseCase.execute
        .mockResolvedValueOnce(Result.ok(mockProduct))   // prod-1 @ 1500000 × 2 = 300000000
        .mockResolvedValueOnce(Result.ok(product2));     // prod-2 @ 50000 × 3 = 15000000

      const items = [
        { productId: 'prod-1', quantity: 2 },
        { productId: 'prod-2', quantity: 3 },
      ];

      const result = await service.validateAndCalculatePrice(items);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().validatedProducts).toHaveLength(2);
      expect(result.getValue().totalProductPriceInCents).toBe(300000000 + 15000000);
    });

    it('should stop on first product error (fail fast)', async () => {
      getProductByIdUseCase.execute
        .mockResolvedValueOnce(Result.fail(new Error('Not found')))
        .mockResolvedValueOnce(Result.ok(mockProduct));

      const items = [
        { productId: 'not-exist', quantity: 1 },
        { productId: 'prod-1', quantity: 1 },
      ];

      const result = await service.validateAndCalculatePrice(items);

      expect(result.isFailure).toBe(true);
      expect(getProductByIdUseCase.execute).toHaveBeenCalledTimes(1);
    });

    it('should accept exactly available stock quantity', async () => {
      getProductByIdUseCase.execute.mockResolvedValue(Result.ok(mockProduct)); // stock = 10

      const result = await service.validateAndCalculatePrice([{ productId: 'prod-1', quantity: 10 }]);

      expect(result.isSuccess).toBe(true);
    });
  });
});
