import { TransactionStatus } from '../../../transactions/domain/enums/transaction-status.enum';

export interface PaymentProduct {
  productId: string;
  quantity: number;
}

export class Payment {
  constructor(
    public readonly id: string,
    public readonly reference: string,
    public readonly customerId: string,
    public readonly products: PaymentProduct[],
    public readonly status: TransactionStatus,
    public readonly productPriceInCents: number,
    public readonly baseFeeInCents: number,
    public readonly deliveryFeeInCents: number,
    public readonly discountAmountInCents: number,
    public readonly totalAmountInCents: number,
    public readonly currency: string,
    public readonly installments: number,
    public readonly cardToken: string,
    public readonly discountCodeId?: string,
    public readonly wompiTransactionId?: string,
    public readonly errorMessage?: string,
    public readonly wompiResponse?: Record<string, any>,
    public readonly createdAt: Date = new Date(),
    public readonly updatedAt: Date = new Date(),
  ) {}

  static create(props: {
    id: string;
    reference: string;
    customerId: string;
    products: PaymentProduct[];
    productPriceInCents: number;
    baseFeeInCents: number;
    deliveryFeeInCents: number;
    discountAmountInCents: number;
    totalAmountInCents: number;
    currency: string;
    installments: number;
    cardToken: string;
    discountCodeId?: string;
  }): Payment {
    return new Payment(
      props.id,
      props.reference,
      props.customerId,
      props.products,
      TransactionStatus.PENDING,
      props.productPriceInCents,
      props.baseFeeInCents,
      props.deliveryFeeInCents,
      props.discountAmountInCents,
      props.totalAmountInCents,
      props.currency,
      props.installments,
      props.cardToken,
      props.discountCodeId,
      undefined,
      undefined,
      undefined,
      new Date(),
      new Date(),
    );
  }

  updateStatus(
    newStatus: TransactionStatus,
    wompiTransactionId?: string,
    wompiResponse?: Record<string, any>,
    errorMessage?: string,
  ): Payment {
    return new Payment(
      this.id,
      this.reference,
      this.customerId,
      this.products,
      newStatus,
      this.productPriceInCents,
      this.baseFeeInCents,
      this.deliveryFeeInCents,
      this.discountAmountInCents,
      this.totalAmountInCents,
      this.currency,
      this.installments,
      this.cardToken,
      this.discountCodeId,
      wompiTransactionId ?? this.wompiTransactionId,
      errorMessage ?? this.errorMessage,
      wompiResponse ?? this.wompiResponse,
      this.createdAt,
      new Date(),
    );
  }

  isApproved(): boolean {
    return this.status === TransactionStatus.APPROVED;
  }

  isFinal(): boolean {
    return (
      this.status === TransactionStatus.APPROVED ||
      this.status === TransactionStatus.DECLINED ||
      this.status === TransactionStatus.VOIDED
    );
  }
}
