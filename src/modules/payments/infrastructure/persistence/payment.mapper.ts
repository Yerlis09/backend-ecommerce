import { Payment } from '../../domain/entities/payment.entity';
import { PaymentSchema } from './payment.schema';

export class PaymentMapper {
  static toDomain(schema: PaymentSchema): Payment {
    return new Payment(
      schema.id,
      schema.reference,
      schema.customerId,
      schema.products ?? [],
      schema.status,
      Number(schema.productPriceInCents),
      Number(schema.baseFeeInCents),
      Number(schema.deliveryFeeInCents),
      Number(schema.discountAmountInCents),
      Number(schema.totalAmountInCents),
      schema.currency,
      schema.installments,
      schema.cardToken,
      schema.discountCodeId,
      schema.wompiTransactionId,
      schema.errorMessage,
      schema.wompiResponse,
      schema.createdAt,
      schema.updatedAt,
    );
  }

  static toSchema(domain: Payment): Partial<PaymentSchema> {
    return {
      id: domain.id,
      reference: domain.reference,
      customerId: domain.customerId,
      products: domain.products,
      discountCodeId: domain.discountCodeId,
      wompiTransactionId: domain.wompiTransactionId,
      status: domain.status,
      productPriceInCents: domain.productPriceInCents,
      baseFeeInCents: domain.baseFeeInCents,
      deliveryFeeInCents: domain.deliveryFeeInCents,
      discountAmountInCents: domain.discountAmountInCents,
      totalAmountInCents: domain.totalAmountInCents,
      currency: domain.currency,
      installments: domain.installments,
      cardToken: domain.cardToken,
      errorMessage: domain.errorMessage,
      wompiResponse: domain.wompiResponse,
    };
  }
}
