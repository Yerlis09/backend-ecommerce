import { PaymentMapper } from './payment.mapper';
import { PaymentSchema } from './payment.schema';
import { TransactionStatus } from '../../../transactions/domain/enums/transaction-status.enum';

describe('PaymentMapper', () => {
  const mockDate = new Date('2024-01-01T00:00:00Z');

  const mockSchema: PaymentSchema = {
    id: 'pay-123',
    reference: 'REF-001',
    customerId: 'cust-456',
    products: [{ productId: 'prod-1', quantity: 2 }],
    status: TransactionStatus.APPROVED,
    productPriceInCents: 200000,
    baseFeeInCents: 1000,
    deliveryFeeInCents: 5000,
    discountAmountInCents: 0,
    totalAmountInCents: 206000,
    currency: 'COP',
    installments: 1,
    cardToken: 'tok_card_123',
    discountCodeId: 'dc-123',
    wompiTransactionId: 'wompi-txn-abc',
    errorMessage: null,
    wompiResponse: { status: 'APPROVED' },
    createdAt: mockDate,
    updatedAt: mockDate,
  };

  describe('toDomain', () => {
    it('should map schema to domain Payment correctly', () => {
      const domain = PaymentMapper.toDomain(mockSchema);

      expect(domain.id).toBe('pay-123');
      expect(domain.reference).toBe('REF-001');
      expect(domain.customerId).toBe('cust-456');
      expect(domain.status).toBe(TransactionStatus.APPROVED);
    });

    it('should convert numeric strings to numbers', () => {
      const schemaWithStrings = {
        ...mockSchema,
        productPriceInCents: '200000' as any,
        baseFeeInCents: '1000' as any,
        totalAmountInCents: '206000' as any,
      };
      const domain = PaymentMapper.toDomain(schemaWithStrings);

      expect(typeof domain.productPriceInCents).toBe('number');
      expect(domain.productPriceInCents).toBe(200000);
    });

    it('should use empty array when products is null', () => {
      const schemaWithNull = { ...mockSchema, products: null };
      const domain = PaymentMapper.toDomain(schemaWithNull);

      expect(domain.products).toEqual([]);
    });

    it('should map optional fields correctly', () => {
      const domain = PaymentMapper.toDomain(mockSchema);

      expect(domain.discountCodeId).toBe('dc-123');
      expect(domain.wompiTransactionId).toBe('wompi-txn-abc');
      expect(domain.wompiResponse).toEqual({ status: 'APPROVED' });
    });

    it('should preserve dates', () => {
      const domain = PaymentMapper.toDomain(mockSchema);

      expect(domain.createdAt).toBe(mockDate);
      expect(domain.updatedAt).toBe(mockDate);
    });
  });

  describe('toSchema', () => {
    it('should map domain Payment to schema correctly', () => {
      const domain = PaymentMapper.toDomain(mockSchema);
      const schema = PaymentMapper.toSchema(domain);

      expect(schema.id).toBe('pay-123');
      expect(schema.reference).toBe('REF-001');
      expect(schema.status).toBe(TransactionStatus.APPROVED);
      expect(schema.totalAmountInCents).toBe(206000);
    });

    it('should be bidirectionally consistent', () => {
      const domain = PaymentMapper.toDomain(mockSchema);
      const schema = PaymentMapper.toSchema(domain);
      const domainAgain = PaymentMapper.toDomain(schema as PaymentSchema);

      expect(domainAgain.id).toBe(domain.id);
      expect(domainAgain.totalAmountInCents).toBe(domain.totalAmountInCents);
    });
  });
});
