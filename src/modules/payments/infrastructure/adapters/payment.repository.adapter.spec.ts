import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaymentRepositoryAdapter } from './payment.repository.adapter';
import { PaymentSchema } from '../persistence/payment.schema';
import { Payment } from '../../domain/entities/payment.entity';
import { TransactionStatus } from '../../../transactions/domain/enums/transaction-status.enum';

describe('PaymentRepositoryAdapter', () => {
  let adapter: PaymentRepositoryAdapter;
  let repository: jest.Mocked<Repository<PaymentSchema>>;

  const mockDate = new Date('2024-01-01T00:00:00Z');

  const mockSchema: PaymentSchema = {
    id: 'pay-123',
    reference: 'REF-001',
    customerId: 'cust-456',
    products: [{ productId: 'prod-1', quantity: 1 }],
    status: TransactionStatus.APPROVED,
    productPriceInCents: 200000,
    baseFeeInCents: 1000,
    deliveryFeeInCents: 5000,
    discountAmountInCents: 0,
    totalAmountInCents: 206000,
    currency: 'COP',
    installments: 1,
    cardToken: 'tok_card',
    discountCodeId: null,
    wompiTransactionId: 'wompi-txn-abc',
    errorMessage: null,
    wompiResponse: null,
    createdAt: mockDate,
    updatedAt: mockDate,
  };

  const mockPayment = new Payment(
    'pay-123', 'REF-001', 'cust-456',
    [{ productId: 'prod-1', quantity: 1 }],
    TransactionStatus.APPROVED,
    200000, 1000, 5000, 0, 206000,
    'COP', 1, 'tok_card', undefined, 'wompi-txn-abc',
    undefined, undefined, mockDate, mockDate,
  );

  beforeEach(async () => {
    const mockRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
      update: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentRepositoryAdapter,
        {
          provide: getRepositoryToken(PaymentSchema),
          useValue: mockRepo,
        },
      ],
    }).compile();

    adapter = module.get<PaymentRepositoryAdapter>(PaymentRepositoryAdapter);
    repository = module.get(getRepositoryToken(PaymentSchema));
  });

  it('should be defined', () => {
    expect(adapter).toBeDefined();
  });

  describe('create', () => {
    it('should create a payment successfully', async () => {
      (repository.create as jest.Mock).mockReturnValue(mockSchema);
      repository.save.mockResolvedValue(mockSchema);

      const result = await adapter.create(mockPayment);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().id).toBe('pay-123');
    });

    it('should return failure when save throws', async () => {
      (repository.create as jest.Mock).mockReturnValue(mockSchema);
      repository.save.mockRejectedValue(new Error('DB error'));

      const result = await adapter.create(mockPayment);

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('Failed to create payment');
    });
  });

  describe('findById', () => {
    it('should find a payment by id', async () => {
      repository.findOne.mockResolvedValue(mockSchema);

      const result = await adapter.findById('pay-123');

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().id).toBe('pay-123');
    });

    it('should return failure when payment is not found', async () => {
      repository.findOne.mockResolvedValue(null);

      const result = await adapter.findById('non-existent');

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('no encontrado');
    });

    it('should return failure when findOne throws', async () => {
      repository.findOne.mockRejectedValue(new Error('DB error'));

      const result = await adapter.findById('pay-123');

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('Failed to find payment');
    });
  });

  describe('update', () => {
    it('should update a payment and return updated data', async () => {
      (repository.update as jest.Mock).mockResolvedValue({ affected: 1 });
      repository.findOne.mockResolvedValue(mockSchema);

      const result = await adapter.update(mockPayment);

      expect(result.isSuccess).toBe(true);
      expect(repository.update).toHaveBeenCalledWith('pay-123', expect.any(Object));
    });

    it('should return failure when update throws', async () => {
      (repository.update as jest.Mock).mockRejectedValue(new Error('DB error'));

      const result = await adapter.update(mockPayment);

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('Failed to update payment');
    });
  });

  describe('findByCustomerId', () => {
    it('should return payments for a customer', async () => {
      repository.find.mockResolvedValue([mockSchema]);

      const result = await adapter.findByCustomerId('cust-456');

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(1);
      expect(repository.find).toHaveBeenCalledWith({
        where: { customerId: 'cust-456' },
        order: { createdAt: 'DESC' },
      });
    });

    it('should return empty array when no payments found', async () => {
      repository.find.mockResolvedValue([]);

      const result = await adapter.findByCustomerId('cust-no-payments');

      expect(result.isSuccess).toBe(true);
      expect(result.getValue()).toHaveLength(0);
    });

    it('should return failure when find throws', async () => {
      repository.find.mockRejectedValue(new Error('DB error'));

      const result = await adapter.findByCustomerId('cust-456');

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('Failed to find payments');
    });
  });

  describe('findByReference', () => {
    it('should find payment by reference', async () => {
      repository.findOne.mockResolvedValue(mockSchema);

      const result = await adapter.findByReference('REF-001');

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().reference).toBe('REF-001');
    });

    it('should return failure when reference not found', async () => {
      repository.findOne.mockResolvedValue(null);

      const result = await adapter.findByReference('REF-NOTEXIST');

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('no encontrado');
    });

    it('should return failure when findOne throws', async () => {
      repository.findOne.mockRejectedValue(new Error('DB error'));

      const result = await adapter.findByReference('REF-001');

      expect(result.isFailure).toBe(true);
    });
  });
});
