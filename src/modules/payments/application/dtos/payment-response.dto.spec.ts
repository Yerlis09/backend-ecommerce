import { PaymentResponseDto } from './payment-response.dto';
import { Payment } from '../../domain/entities/payment.entity';
import { TransactionStatus } from '../../../transactions/domain/enums/transaction-status.enum';

describe('PaymentResponseDto', () => {
  const mockDate = new Date('2024-01-01T00:00:00Z');

  const mockPayment = new Payment(
    'pay-123', 'REF-001', 'cust-456',
    [{ productId: 'prod-1', quantity: 2 }],
    TransactionStatus.APPROVED,
    200000, 1000, 5000, 20000, 186000,
    'COP', 1, 'tok_card', 'dc-123', 'wompi-txn-abc',
    'error msg', { key: 'val' }, mockDate, mockDate,
  );

  describe('fromEntity', () => {
    it('should map all payment entity fields to DTO', () => {
      const dto = PaymentResponseDto.fromEntity(mockPayment);

      expect(dto.id).toBe('pay-123');
      expect(dto.reference).toBe('REF-001');
      expect(dto.customerId).toBe('cust-456');
      expect(dto.status).toBe(TransactionStatus.APPROVED);
      expect(dto.wompiTransactionId).toBe('wompi-txn-abc');
      expect(dto.discountCodeId).toBe('dc-123');
    });

    it('should map financial amounts correctly', () => {
      const dto = PaymentResponseDto.fromEntity(mockPayment);

      expect(dto.productPriceInCents).toBe(200000);
      expect(dto.baseFeeInCents).toBe(1000);
      expect(dto.deliveryFeeInCents).toBe(5000);
      expect(dto.discountAmountInCents).toBe(20000);
      expect(dto.totalAmountInCents).toBe(186000);
    });

    it('should map products list correctly', () => {
      const dto = PaymentResponseDto.fromEntity(mockPayment);

      expect(dto.products).toHaveLength(1);
      expect(dto.products[0].productId).toBe('prod-1');
      expect(dto.products[0].quantity).toBe(2);
    });

    it('should map optional fields correctly', () => {
      const dto = PaymentResponseDto.fromEntity(mockPayment);

      expect(dto.errorMessage).toBe('error msg');
      expect(dto.currency).toBe('COP');
      expect(dto.installments).toBe(1);
    });

    it('should map dates correctly', () => {
      const dto = PaymentResponseDto.fromEntity(mockPayment);

      expect(dto.createdAt).toBe(mockDate);
      expect(dto.updatedAt).toBe(mockDate);
    });

    it('should handle undefined optional fields', () => {
      const paymentNoOptionals = new Payment(
        'pay-456', 'REF-002', 'cust-789',
        [], TransactionStatus.PENDING,
        100000, 1000, 5000, 0, 106000,
        'COP', 1, 'tok_card',
        undefined, undefined, undefined, undefined,
        mockDate, mockDate,
      );
      const dto = PaymentResponseDto.fromEntity(paymentNoOptionals);

      expect(dto.wompiTransactionId).toBeUndefined();
      expect(dto.discountCodeId).toBeUndefined();
      expect(dto.errorMessage).toBeUndefined();
    });
  });
});
