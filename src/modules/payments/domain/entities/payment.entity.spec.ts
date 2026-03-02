import { Payment, PaymentProduct } from './payment.entity';
import { TransactionStatus } from '../../../transactions/domain/enums/transaction-status.enum';

describe('Payment Entity', () => {
  const mockProducts: PaymentProduct[] = [
    { productId: 'prod-1', quantity: 2 },
    { productId: 'prod-2', quantity: 1 },
  ];

  const mockDate = new Date('2024-01-01T00:00:00Z');

  const basePaymentProps = {
    id: 'pay-123',
    reference: 'REF-001',
    customerId: 'cust-456',
    products: mockProducts,
    productPriceInCents: 200000,
    baseFeeInCents: 1000,
    deliveryFeeInCents: 5000,
    discountAmountInCents: 0,
    totalAmountInCents: 206000,
    currency: 'COP',
    installments: 1,
    cardToken: 'tok_card_abc123',
  };

  describe('create', () => {
    it('should create a payment with PENDING status by default', () => {
      const payment = Payment.create(basePaymentProps);

      expect(payment.status).toBe(TransactionStatus.PENDING);
      expect(payment.id).toBe('pay-123');
      expect(payment.reference).toBe('REF-001');
    });

    it('should assign undefined to wompiTransactionId when created', () => {
      const payment = Payment.create(basePaymentProps);

      expect(payment.wompiTransactionId).toBeUndefined();
      expect(payment.errorMessage).toBeUndefined();
    });

    it('should store products correctly', () => {
      const payment = Payment.create(basePaymentProps);

      expect(payment.products).toHaveLength(2);
      expect(payment.products[0].productId).toBe('prod-1');
      expect(payment.products[0].quantity).toBe(2);
    });

    it('should store financial amounts correctly', () => {
      const payment = Payment.create(basePaymentProps);

      expect(payment.productPriceInCents).toBe(200000);
      expect(payment.baseFeeInCents).toBe(1000);
      expect(payment.deliveryFeeInCents).toBe(5000);
      expect(payment.totalAmountInCents).toBe(206000);
    });

    it('should store optional discountCodeId when provided', () => {
      const payment = Payment.create({ ...basePaymentProps, discountCodeId: 'dc-id-123' });

      expect(payment.discountCodeId).toBe('dc-id-123');
    });

    it('should not have discountCodeId when not provided', () => {
      const payment = Payment.create(basePaymentProps);

      expect(payment.discountCodeId).toBeUndefined();
    });
  });

  describe('updateStatus', () => {
    it('should return a new payment with the updated status', () => {
      const payment = Payment.create(basePaymentProps);
      const updated = payment.updateStatus(TransactionStatus.APPROVED, 'wompi-txn-abc');

      expect(updated.status).toBe(TransactionStatus.APPROVED);
      expect(updated.wompiTransactionId).toBe('wompi-txn-abc');
    });

    it('should preserve all original fields after status update', () => {
      const payment = Payment.create(basePaymentProps);
      const updated = payment.updateStatus(TransactionStatus.APPROVED);

      expect(updated.id).toBe(payment.id);
      expect(updated.reference).toBe(payment.reference);
      expect(updated.totalAmountInCents).toBe(payment.totalAmountInCents);
    });

    it('should store wompiResponse when provided', () => {
      const payment = Payment.create(basePaymentProps);
      const wompiResponse = { data: { id: 'txn-123', status: 'APPROVED' } };
      const updated = payment.updateStatus(TransactionStatus.APPROVED, 'wompi-txn-123', wompiResponse);

      expect(updated.wompiResponse).toEqual(wompiResponse);
    });

    it('should store errorMessage when provided', () => {
      const payment = Payment.create(basePaymentProps);
      const updated = payment.updateStatus(
        TransactionStatus.DECLINED,
        undefined,
        undefined,
        'Fondos insuficientes',
      );

      expect(updated.status).toBe(TransactionStatus.DECLINED);
      expect(updated.errorMessage).toBe('Fondos insuficientes');
    });

    it('should keep existing wompiTransactionId when not provided', () => {
      const payment = new Payment(
        'pay-123', 'REF-001', 'cust-456', mockProducts,
        TransactionStatus.PENDING, 200000, 1000, 5000, 0, 206000,
        'COP', 1, 'tok_card', undefined, 'wompi-existing', undefined, undefined,
        mockDate, mockDate,
      );
      const updated = payment.updateStatus(TransactionStatus.APPROVED);

      expect(updated.wompiTransactionId).toBe('wompi-existing');
    });
  });

  describe('isApproved', () => {
    it('should return true when status is APPROVED', () => {
      const payment = Payment.create(basePaymentProps);
      const approved = payment.updateStatus(TransactionStatus.APPROVED);

      expect(approved.isApproved()).toBe(true);
    });

    it('should return false when status is PENDING', () => {
      const payment = Payment.create(basePaymentProps);

      expect(payment.isApproved()).toBe(false);
    });

    it('should return false when status is DECLINED', () => {
      const payment = Payment.create(basePaymentProps);
      const declined = payment.updateStatus(TransactionStatus.DECLINED);

      expect(declined.isApproved()).toBe(false);
    });
  });

  describe('isFinal', () => {
    it('should return true for APPROVED status', () => {
      const payment = Payment.create(basePaymentProps).updateStatus(TransactionStatus.APPROVED);

      expect(payment.isFinal()).toBe(true);
    });

    it('should return true for DECLINED status', () => {
      const payment = Payment.create(basePaymentProps).updateStatus(TransactionStatus.DECLINED);

      expect(payment.isFinal()).toBe(true);
    });

    it('should return true for VOIDED status', () => {
      const payment = Payment.create(basePaymentProps).updateStatus(TransactionStatus.VOIDED);

      expect(payment.isFinal()).toBe(true);
    });

    it('should return false for PENDING status', () => {
      const payment = Payment.create(basePaymentProps);

      expect(payment.isFinal()).toBe(false);
    });

    it('should return false for ERROR status', () => {
      const payment = Payment.create(basePaymentProps).updateStatus(TransactionStatus.ERROR);

      expect(payment.isFinal()).toBe(false);
    });
  });
});
