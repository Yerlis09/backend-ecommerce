import { Test, TestingModule } from '@nestjs/testing';
import { StockTransitionService } from './stock-transition.service';
import { StockManagerService } from '../../../products/application/services/stock-manager.service';
import { Payment, PaymentProduct } from '../../domain/entities/payment.entity';
import { TransactionStatus } from '../../../transactions/domain/enums/transaction-status.enum';
import { Result } from 'src/shared/results';

describe('StockTransitionService', () => {
  let service: StockTransitionService;
  let stockManagerService: jest.Mocked<StockManagerService>;

  const mockDate = new Date('2024-01-01T00:00:00Z');

  const mockProducts: PaymentProduct[] = [
    { productId: 'prod-1', quantity: 2 },
    { productId: 'prod-2', quantity: 1 },
  ];

  const buildPayment = (status: TransactionStatus): Payment =>
    new Payment(
      'pay-123', 'REF-001', 'cust-456', mockProducts,
      status, 200000, 1000, 5000, 0, 206000,
      'COP', 1, 'tok_card', undefined, undefined, undefined, undefined,
      mockDate, mockDate,
    );

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StockTransitionService,
        {
          provide: StockManagerService,
          useValue: {
            deductStock: jest.fn(),
            restoreStock: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<StockTransitionService>(StockTransitionService);
    stockManagerService = module.get(StockManagerService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('handleTransition', () => {
    it('should deduct stock when transitioning PENDING → APPROVED', async () => {
      stockManagerService.deductStock.mockResolvedValue(Result.ok(undefined));
      const approvedPayment = buildPayment(TransactionStatus.APPROVED);

      await service.handleTransition(TransactionStatus.PENDING, approvedPayment);

      expect(stockManagerService.deductStock).toHaveBeenCalledTimes(1);
      expect(stockManagerService.restoreStock).not.toHaveBeenCalled();
    });

    it('should restore stock when transitioning APPROVED → DECLINED', async () => {
      stockManagerService.restoreStock.mockResolvedValue(Result.ok(undefined));
      const declinedPayment = buildPayment(TransactionStatus.DECLINED);

      await service.handleTransition(TransactionStatus.APPROVED, declinedPayment);

      expect(stockManagerService.restoreStock).toHaveBeenCalledTimes(1);
      expect(stockManagerService.deductStock).not.toHaveBeenCalled();
    });

    it('should restore stock when transitioning APPROVED → ERROR', async () => {
      stockManagerService.restoreStock.mockResolvedValue(Result.ok(undefined));
      const errorPayment = buildPayment(TransactionStatus.ERROR);

      await service.handleTransition(TransactionStatus.APPROVED, errorPayment);

      expect(stockManagerService.restoreStock).toHaveBeenCalledTimes(1);
    });

    it('should restore stock when transitioning APPROVED → VOIDED', async () => {
      stockManagerService.restoreStock.mockResolvedValue(Result.ok(undefined));
      const voidedPayment = buildPayment(TransactionStatus.VOIDED);

      await service.handleTransition(TransactionStatus.APPROVED, voidedPayment);

      expect(stockManagerService.restoreStock).toHaveBeenCalledTimes(1);
    });

    it('should not call any stock method for irrelevant transitions', async () => {
      const pendingPayment = buildPayment(TransactionStatus.PENDING);

      await service.handleTransition(TransactionStatus.PENDING, pendingPayment);

      expect(stockManagerService.deductStock).not.toHaveBeenCalled();
      expect(stockManagerService.restoreStock).not.toHaveBeenCalled();
    });

    it('should log warning but not throw when deductStock fails', async () => {
      stockManagerService.deductStock.mockResolvedValue(
        Result.fail(new Error('Stock update failed')),
      );
      const approvedPayment = buildPayment(TransactionStatus.APPROVED);

      await expect(
        service.handleTransition(TransactionStatus.PENDING, approvedPayment),
      ).resolves.not.toThrow();
    });

    it('should log warning but not throw when restoreStock fails', async () => {
      stockManagerService.restoreStock.mockResolvedValue(
        Result.fail(new Error('Restore failed')),
      );
      const declinedPayment = buildPayment(TransactionStatus.DECLINED);

      await expect(
        service.handleTransition(TransactionStatus.APPROVED, declinedPayment),
      ).resolves.not.toThrow();
    });
  });
});
