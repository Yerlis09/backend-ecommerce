import { Test, TestingModule } from '@nestjs/testing';
import { GetPaymentsByCustomerUseCase } from './get-payments-by-customer.use-case';
import { IPaymentRepository, PAYMENT_REPOSITORY } from '../../domain/ports/payment.repository.port';
import { ICustomerRepository, CUSTOMER_REPOSITORY } from '../../../customers/domain/ports/customer.repository.port';
import { Payment } from '../../domain/entities/payment.entity';
import { Customer } from '../../../customers/domain/entities/customer.entity';
import { TransactionStatus } from '../../../transactions/domain/enums/transaction-status.enum';
import { Result } from 'src/shared/results';

describe('GetPaymentsByCustomerUseCase', () => {
  let useCase: GetPaymentsByCustomerUseCase;
  let paymentRepository: jest.Mocked<IPaymentRepository>;
  let customerRepository: jest.Mocked<ICustomerRepository>;

  const mockDate = new Date('2024-01-01T00:00:00Z');

  const mockCustomer = new Customer(
    'cust-123', 'juan@example.com', 'Juan Pérez',
    '+57300', 'Calle 1', 'Bogotá', 'CO', '110111',
    mockDate, mockDate,
  );

  const mockPayment = new Payment(
    'pay-123', 'REF-001', 'cust-123',
    [{ productId: 'prod-1', quantity: 1 }],
    TransactionStatus.APPROVED,
    100000, 1000, 5000, 0, 106000,
    'COP', 1, 'tok_card', undefined, 'wompi-txn-123',
    undefined, undefined, mockDate, mockDate,
  );

  beforeEach(async () => {
    const mockPayRepo: Partial<jest.Mocked<IPaymentRepository>> = {
      findByCustomerId: jest.fn(),
    };
    const mockCustRepo: Partial<jest.Mocked<ICustomerRepository>> = {
      findByEmail: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetPaymentsByCustomerUseCase,
        { provide: PAYMENT_REPOSITORY, useValue: mockPayRepo },
        { provide: CUSTOMER_REPOSITORY, useValue: mockCustRepo },
      ],
    }).compile();

    useCase = module.get<GetPaymentsByCustomerUseCase>(GetPaymentsByCustomerUseCase);
    paymentRepository = module.get(PAYMENT_REPOSITORY);
    customerRepository = module.get(CUSTOMER_REPOSITORY);
  });

  it('should be defined', () => {
    expect(useCase).toBeDefined();
  });

  describe('execute', () => {
    it('should return payment DTOs for a valid customer email', async () => {
      customerRepository.findByEmail.mockResolvedValue(Result.ok(mockCustomer));
      paymentRepository.findByCustomerId.mockResolvedValue(Result.ok([mockPayment]));

      const result = await useCase.execute('juan@example.com');

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(1);
      expect(result.getValue()[0].id).toBe('pay-123');
    });

    it('should return empty array when customer has no payments', async () => {
      customerRepository.findByEmail.mockResolvedValue(Result.ok(mockCustomer));
      paymentRepository.findByCustomerId.mockResolvedValue(Result.ok([]));

      const result = await useCase.execute('juan@example.com');

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(0);
    });

    it('should return failure when email is empty', async () => {
      const result = await useCase.execute('');

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toBe('El email del cliente es requerido');
      expect(customerRepository.findByEmail).not.toHaveBeenCalled();
    });

    it('should return failure when customer is not found', async () => {
      customerRepository.findByEmail.mockResolvedValue(
        Result.fail(new Error('Not found')),
      );

      const result = await useCase.execute('notfound@example.com');

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('Cliente no encontrado');
    });

    it('should return failure when payment repository fails', async () => {
      customerRepository.findByEmail.mockResolvedValue(Result.ok(mockCustomer));
      paymentRepository.findByCustomerId.mockResolvedValue(
        Result.fail(new Error('DB error')),
      );

      const result = await useCase.execute('juan@example.com');

      expect(result.isFailure).toBe(true);
    });
  });
});
