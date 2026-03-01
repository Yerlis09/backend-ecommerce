import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Payment, PaymentProduct } from '../../domain/entities/payment.entity';

export class PaymentResponseDto {
  @ApiProperty({ description: 'ID interno del pago' })
  id: string;

  @ApiProperty({ description: 'Referencia única del pago' })
  reference: string;

  @ApiPropertyOptional({ description: 'ID de la transacción en Wompi' })
  wompiTransactionId?: string;

  @ApiProperty({ description: 'Estado del pago', example: 'PENDING' })
  status: string;

  @ApiProperty({ description: 'ID del cliente' })
  customerId: string;

  @ApiProperty({
    description: 'Lista de productos del pedido con sus cantidades',
    example: [{ productId: '550e8400-e29b-41d4-a716-446655440000', quantity: 2 }],
  })
  products: PaymentProduct[];

  @ApiPropertyOptional({ description: 'ID del código de descuento aplicado' })
  discountCodeId?: string;

  @ApiProperty({ description: 'Precio total de productos en centavos (suma precio × cantidad)', example: 5000000 })
  productPriceInCents: number;

  @ApiProperty({ description: 'Tarifa base en centavos', example: 1000 })
  baseFeeInCents: number;

  @ApiProperty({ description: 'Tarifa de envío en centavos', example: 5000 })
  deliveryFeeInCents: number;

  @ApiProperty({ description: 'Monto de descuento en centavos', example: 0 })
  discountAmountInCents: number;

  @ApiProperty({ description: 'Monto total cobrado en centavos', example: 5006000 })
  totalAmountInCents: number;

  @ApiProperty({ description: 'Moneda', example: 'COP' })
  currency: string;

  @ApiProperty({ description: 'Número de cuotas', example: 1 })
  installments: number;

  @ApiPropertyOptional({ description: 'Mensaje de error si aplica' })
  errorMessage?: string;

  @ApiProperty({ description: 'Fecha de creación' })
  createdAt: Date;

  @ApiProperty({ description: 'Fecha de última actualización' })
  updatedAt: Date;

  static fromEntity(payment: Payment): PaymentResponseDto {
    const dto = new PaymentResponseDto();
    dto.id = payment.id;
    dto.reference = payment.reference;
    dto.wompiTransactionId = payment.wompiTransactionId;
    dto.status = payment.status;
    dto.customerId = payment.customerId;
    dto.products = payment.products;
    dto.discountCodeId = payment.discountCodeId;
    dto.productPriceInCents = payment.productPriceInCents;
    dto.baseFeeInCents = payment.baseFeeInCents;
    dto.deliveryFeeInCents = payment.deliveryFeeInCents;
    dto.discountAmountInCents = payment.discountAmountInCents;
    dto.totalAmountInCents = payment.totalAmountInCents;
    dto.currency = payment.currency;
    dto.installments = payment.installments;
    dto.errorMessage = payment.errorMessage;
    dto.createdAt = payment.createdAt;
    dto.updatedAt = payment.updatedAt;
    return dto;
  }
}
