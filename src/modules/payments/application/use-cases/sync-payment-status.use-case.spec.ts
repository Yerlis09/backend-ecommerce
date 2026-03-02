import { Test, TestingModule } from '@nestjs/testing';
import { SyncPaymentStatusUseCase } from './sync-payment-status.use-case';
import { IPaymentRepository, PAYMENT_REPOSITORY } from '../../domain/ports/payment.repository.port';
import { WompiApiClient } from '../../../transactions/infrastructure/clients/wompi-api.client';
import { WompiIntegrationService } from '../../../transactions/application/services/wompi-integration.service';
import { StockTransitionService } from '../payment-processing/stock-transition.service';
import { Payment } from '../../domain/entities/payment.entity';
import { TransactionStatus } from '../../../transactions/domain/enums/transaction-status.enum';
import { Result } from 'src/shared/results';

describe('SyncPaymentStatusUseCase', () => {
  let useCase: SyncPaymentStatusUseCase;
  let paymentRepository: jest.Mocked<IPaymentRepository>;
  let wompiApiClient: jest.Mocked<WompiApiClient>;
  let wompiIntegrationService: jest.Mocked<WompiIntegrationService>;
  let stockTransitionService: jest.Mocked<StockTransitionService>;

  const mockDate = new Date('2024-01-01T00:00:00Z');

  const pendingPayment = new Payment(
    'pay-123', 'REF-001', 'cust-456',
    [{ productId: 'prod-1', quantity: 1 }],
    TransactionStatus.PENDING,
    200000, 1000, 5000, 0, 206000,
    'COP', 1, 'tok_card', undefined, 'wompi-txn-abc',
    undefined, undefined, mockDate, mockDate,
  );

  const approvedPayment = pendingPayment.updateStatus(TransactionStatus.APPROVED, 'wompi-txn-abc');

  const wompiResponse = {
    data: {
      id: 'wompi-txn-abc',
      status: 'APPROVED',
      status_message: null,
      reference: 'REF-001',
      amount_in_cents: 206000,
      currency: 'COP',
      customer_email: 'test@example.com',
      payment_method_type: 'CARD',
      created_at: '2024-01-01T00:00:00Z',
    },
  };

  beforeEach(async () => {
    const mockPayRepo: Partial<jest.Mocked<IPaymentRepository>> = {
      findById: jest.fn(),
      update: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SyncPaymentStatusUseCase,
        { provide: PAYMENT_REPOSITORY, useValue: mockPayRepo },
        { provide: WompiApiClient, useValue: { getTransaction: jest.fn() } },
        {
          provide: WompiIntegrationService,
          useValue: { mapWompiStatusToTransactionStatus: jest.fn() },
        },
        {
          provide: StockTransitionService,
          useValue: { handleTransition: jest.fn() },
        },
      ],
    }).compile();

    useCase = module.get<SyncPaymentStatusUseCase>(SyncPaymentStatusUseCase);
    paymentRepository = module.get(PAYMENT_REPOSITORY);
    wompiApiClient = module.get(WompiApiClient);
    wompiIntegrationService = module.get(WompiIntegrationService);
    stockTransitionService = module.get(StockTransitionService);
  });

  it('should be defined', () => {
    expect(useCase).toBeDefined();
  });

  describe('execute', () => {
    it('should return failure when payment is not found', async () => {
      paymentRepository.findById.mockResolvedValue(Result.fail(new Error('Not found')));

      const result = await useCase.execute('pay-999');

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('Pago no encontrado');
    });

    it('should return failure when payment has no wompiTransactionId', async () => {
      const paymentNoWompiId = new Payment(
        'pay-123', 'REF-001', 'cust-456', [],
        TransactionStatus.PENDING, 200000, 1000, 5000, 0, 206000,
        'COP', 1, 'tok_card', undefined, undefined, // no wompiTransactionId
        undefined, undefined, mockDate, mockDate,
      );
      paymentRepository.findById.mockResolvedValue(Result.ok(paymentNoWompiId));

      const result = await useCase.execute('pay-123');

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('no tiene ID de transacción Wompi');
    });

    it('should return current DTO when payment is already in final state', async () => {
      paymentRepository.findById.mockResolvedValue(Result.ok(approvedPayment));

      const result = await useCase.execute('pay-123');

      expect(result.isSuccess).toBe(true);
      expect(wompiApiClient.getTransaction).not.toHaveBeenCalled();
    });

    it('should sync and update status when Wompi returns new status', async () => {
      paymentRepository.findById.mockResolvedValue(Result.ok(pendingPayment));
      wompiApiClient.getTransaction.mockResolvedValue(wompiResponse as any);
      wompiIntegrationService.mapWompiStatusToTransactionStatus.mockReturnValue(
        TransactionStatus.APPROVED,
      );
      paymentRepository.update.mockResolvedValue(Result.ok(approvedPayment));
      stockTransitionService.handleTransition.mockResolvedValue(undefined);

      const result = await useCase.execute('pay-123');

      expect(result.isSuccess).toBe(true);
      expect(paymentRepository.update).toHaveBeenCalled();
      expect(stockTransitionService.handleTransition).toHaveBeenCalledWith(
        TransactionStatus.PENDING,
        approvedPayment,
      );
    });

    it('should return current DTO when Wompi status matches local status', async () => {
      paymentRepository.findById.mockResolvedValue(Result.ok(pendingPayment));
      wompiApiClient.getTransaction.mockResolvedValue({
        ...wompiResponse,
        data: { ...wompiResponse.data, status: 'PENDING' },
      } as any);
      wompiIntegrationService.mapWompiStatusToTransactionStatus.mockReturnValue(
        TransactionStatus.PENDING,
      );

      const result = await useCase.execute('pay-123');

      expect(result.isSuccess).toBe(true);
      expect(paymentRepository.update).not.toHaveBeenCalled();
    });

    it('should return failure when Wompi API throws an error', async () => {
      paymentRepository.findById.mockResolvedValue(Result.ok(pendingPayment));
      wompiApiClient.getTransaction.mockRejectedValue(new Error('Wompi API down'));

      const result = await useCase.execute('pay-123');

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('Error al consultar Wompi');
    });

    it('should return failure when update fails', async () => {
      paymentRepository.findById.mockResolvedValue(Result.ok(pendingPayment));
      wompiApiClient.getTransaction.mockResolvedValue(wompiResponse as any);
      wompiIntegrationService.mapWompiStatusToTransactionStatus.mockReturnValue(
        TransactionStatus.APPROVED,
      );
      paymentRepository.update.mockResolvedValue(Result.fail(new Error('DB error')));

      const result = await useCase.execute('pay-123');

      expect(result.isFailure).toBe(true);
    });
  });
});
