import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { UpdatePaymentFromWebhookUseCase } from './update-payment-from-webhook.use-case';
import { IPaymentRepository, PAYMENT_REPOSITORY } from '../../domain/ports/payment.repository.port';
import { WompiIntegrationService } from '../../../transactions/application/services/wompi-integration.service';
import { StockTransitionService } from '../payment-processing/stock-transition.service';
import { Payment } from '../../domain/entities/payment.entity';
import { TransactionStatus } from '../../../transactions/domain/enums/transaction-status.enum';
import { Result } from 'src/shared/results';
import { WompiWebhookEvent } from '../../../transactions/domain/interfaces/wompi-api.interface';

describe('UpdatePaymentFromWebhookUseCase', () => {
  let useCase: UpdatePaymentFromWebhookUseCase;
  let paymentRepository: jest.Mocked<IPaymentRepository>;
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

  const mockWebhookEvent: WompiWebhookEvent = {
    event: 'transaction.updated',
    data: {
      transaction: {
        id: 'wompi-txn-abc',
        reference: 'REF-001',
        status: 'APPROVED',
        finalized_at: '2024-01-01T00:01:00Z',
      } as any,
    },
    sent_at: '2024-01-01T00:01:00Z',
    timestamp: 1704067260,
    signature: { checksum: 'valid-checksum', properties: [] },
  };

  beforeEach(async () => {
    const mockPayRepo: Partial<jest.Mocked<IPaymentRepository>> = {
      findByReference: jest.fn(),
      update: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UpdatePaymentFromWebhookUseCase,
        { provide: PAYMENT_REPOSITORY, useValue: mockPayRepo },
        {
          provide: WompiIntegrationService,
          useValue: {
            verifyWebhookSignature: jest.fn(),
            mapWompiStatusToTransactionStatus: jest.fn(),
          },
        },
        {
          provide: StockTransitionService,
          useValue: { handleTransition: jest.fn() },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue(null), // no eventsKey by default
          },
        },
      ],
    }).compile();

    useCase = module.get<UpdatePaymentFromWebhookUseCase>(UpdatePaymentFromWebhookUseCase);
    paymentRepository = module.get(PAYMENT_REPOSITORY);
    wompiIntegrationService = module.get(WompiIntegrationService);
    stockTransitionService = module.get(StockTransitionService);
  });

  it('should be defined', () => {
    expect(useCase).toBeDefined();
  });

  describe('execute', () => {
    it('should return null for non-transaction.updated events', async () => {
      const event = { ...mockWebhookEvent, event: 'token.created' };

      const result = await useCase.execute(event as any);

      // Result.ok(null): isSuccess=true pero getValue() lanzaría por _value===null
      expect(result.isSuccess).toBe(true);
      expect(result.isFailure).toBe(false);
      expect(paymentRepository.findByReference).not.toHaveBeenCalled();
    });

    it('should return null when payment reference is not found', async () => {
      paymentRepository.findByReference.mockResolvedValue(
        Result.fail(new Error('Not found')),
      );

      const result = await useCase.execute(mockWebhookEvent);

      // Result.ok(null): isSuccess=true pero getValue() lanzaría por _value===null
      expect(result.isSuccess).toBe(true);
      expect(result.isFailure).toBe(false);
    });

    it('should return current payment DTO when already in final state', async () => {
      paymentRepository.findByReference.mockResolvedValue(Result.ok(approvedPayment));

      const result = await useCase.execute(mockWebhookEvent);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()?.id).toBe('pay-123');
      expect(paymentRepository.update).not.toHaveBeenCalled();
    });

    it('should update payment and handle stock on status change', async () => {
      paymentRepository.findByReference.mockResolvedValue(Result.ok(pendingPayment));
      wompiIntegrationService.mapWompiStatusToTransactionStatus.mockReturnValue(
        TransactionStatus.APPROVED,
      );
      paymentRepository.update.mockResolvedValue(Result.ok(approvedPayment));
      stockTransitionService.handleTransition.mockResolvedValue(undefined);

      const result = await useCase.execute(mockWebhookEvent);

      expect(result.isSuccess).toBe(true);
      expect(paymentRepository.update).toHaveBeenCalled();
      expect(stockTransitionService.handleTransition).toHaveBeenCalledWith(
        TransactionStatus.PENDING,
        approvedPayment,
      );
    });

    it('should return failure when update fails', async () => {
      paymentRepository.findByReference.mockResolvedValue(Result.ok(pendingPayment));
      wompiIntegrationService.mapWompiStatusToTransactionStatus.mockReturnValue(
        TransactionStatus.APPROVED,
      );
      paymentRepository.update.mockResolvedValue(Result.fail(new Error('DB error')));

      const result = await useCase.execute(mockWebhookEvent);

      expect(result.isFailure).toBe(true);
    });

    it('should reject webhook when signature is invalid', async () => {
      const configServiceWithKey = {
        get: jest.fn().mockReturnValue('events-secret-key'),
      };
      const moduleWithKey = await Test.createTestingModule({
        providers: [
          UpdatePaymentFromWebhookUseCase,
          { provide: PAYMENT_REPOSITORY, useValue: { findByReference: jest.fn(), update: jest.fn() } },
          {
            provide: WompiIntegrationService,
            useValue: {
              verifyWebhookSignature: jest.fn().mockReturnValue(false),
              mapWompiStatusToTransactionStatus: jest.fn(),
            },
          },
          { provide: StockTransitionService, useValue: { handleTransition: jest.fn() } },
          { provide: ConfigService, useValue: configServiceWithKey },
        ],
      }).compile();

      const useCaseWithSig = moduleWithKey.get<UpdatePaymentFromWebhookUseCase>(UpdatePaymentFromWebhookUseCase);

      const result = await useCaseWithSig.execute(mockWebhookEvent, 'invalid-checksum');

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('Firma del webhook inválida');
    });
  });
});
