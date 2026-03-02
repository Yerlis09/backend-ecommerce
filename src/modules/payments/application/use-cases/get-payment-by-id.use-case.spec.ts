import { Test, TestingModule } from '@nestjs/testing';
import { GetPaymentByIdUseCase } from './get-payment-by-id.use-case';
import { IPaymentRepository, PAYMENT_REPOSITORY } from '../../domain/ports/payment.repository.port';
import { Payment } from '../../domain/entities/payment.entity';
import { TransactionStatus } from '../../../transactions/domain/enums/transaction-status.enum';
import { Result } from 'src/shared/results';

describe('GetPaymentByIdUseCase', () => {
  let useCase: GetPaymentByIdUseCase;
  let paymentRepository: jest.Mocked<IPaymentRepository>;

  const mockDate = new Date('2024-01-01T00:00:00Z');

  const mockPayment = new Payment(
    'pay-123', 'REF-001', 'cust-456',
    [{ productId: 'prod-1', quantity: 2 }],
    TransactionStatus.APPROVED,
    200000, 1000, 5000, 0, 206000,
    'COP', 1, 'tok_card', undefined, 'wompi-txn-123',
    undefined, undefined, mockDate, mockDate,
  );

  beforeEach(async () => {
    const mockRepository: Partial<jest.Mocked<IPaymentRepository>> = {
      findById: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetPaymentByIdUseCase,
        {
          provide: PAYMENT_REPOSITORY,
          useValue: mockRepository,
        },
      ],
    }).compile();

    useCase = module.get<GetPaymentByIdUseCase>(GetPaymentByIdUseCase);
    paymentRepository = module.get(PAYMENT_REPOSITORY);
  });

  it('should be defined', () => {
    expect(useCase).toBeDefined();
  });

  describe('execute', () => {
    it('should return a payment DTO when found by id', async () => {
      paymentRepository.findById.mockResolvedValue(Result.ok(mockPayment));

      const result = await useCase.execute('pay-123');

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().id).toBe('pay-123');
      expect(paymentRepository.findById).toHaveBeenCalledWith('pay-123');
    });

    it('should return failure when payment is not found', async () => {
      paymentRepository.findById.mockResolvedValue(
        Result.fail(new Error('Pago no encontrado')),
      );

      const result = await useCase.execute('non-existent');

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toBe('Pago no encontrado');
    });

    it('should return failure when id is empty string', async () => {
      const result = await useCase.execute('');

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toBe('El ID del pago es requerido');
      expect(paymentRepository.findById).not.toHaveBeenCalled();
    });

    it('should return failure when repository throws an error', async () => {
      paymentRepository.findById.mockResolvedValue(
        Result.fail(new Error('Database error')),
      );

      const result = await useCase.execute('pay-123');

      expect(result.isFailure).toBe(true);
    });
  });
});
