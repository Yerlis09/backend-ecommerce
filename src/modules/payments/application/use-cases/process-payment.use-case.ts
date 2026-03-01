import { Inject, Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';

import { Result } from 'src/shared/results';
import { Payment } from '../../domain/entities/payment.entity';
import {
  type IPaymentRepository,
  PAYMENT_REPOSITORY,
} from '../../domain/ports/payment.repository.port';
import { CreatePaymentDto } from '../dtos/create-payment.dto';
import { PaymentResponseDto } from '../dtos/payment-response.dto';

import { CustomerResolverService } from '../payment-processing/customer-resolver.service';
import { ProductValidatorService } from '../payment-processing/product-validator.service';
import { AmountsCalculatorService } from '../payment-processing/amounts-calculator.service';
import { WompiTransactionPoller } from '../payment-processing/wompi-transaction.poller';
import { StockTransitionService } from '../payment-processing/stock-transition.service';

import { WompiIntegrationService } from '../../../transactions/application/services/wompi-integration.service';
import { WompiApiClient } from '../../../transactions/infrastructure/clients/wompi-api.client';
import {
  WompiPaymentMethod,
  WompiTransactionStatus,
} from '../../../transactions/domain/interfaces/wompi-api.interface';
import { TransactionStatus } from '../../../transactions/domain/enums/transaction-status.enum';

@Injectable()
export class ProcessPaymentUseCase {
  private readonly logger = new Logger(ProcessPaymentUseCase.name);

  constructor(
    @Inject(PAYMENT_REPOSITORY)
    private readonly paymentRepository: IPaymentRepository,

    private readonly customerResolver: CustomerResolverService,
    private readonly productValidator: ProductValidatorService,
    private readonly amountsCalculator: AmountsCalculatorService,
    private readonly wompiPoller: WompiTransactionPoller,
    private readonly stockTransition: StockTransitionService,
    private readonly wompiIntegrationService: WompiIntegrationService,
    private readonly wompiApiClient: WompiApiClient,
  ) {}

  async execute(dto: CreatePaymentDto): Promise<Result<PaymentResponseDto, Error>> {
    try {
      // ── 1. Resolver o crear el cliente ──────────────────────────────────
      const customerResult = await this.customerResolver.resolve(dto.customer);
      if (customerResult.isFailure) return Result.fail(customerResult.getError());
      const customer = customerResult.getValue();

      // ── 2. Validar productos y calcular precio total ────────────────────
      const productsResult = await this.productValidator.validateAndCalculatePrice(dto.products);
      if (productsResult.isFailure) return Result.fail(productsResult.getError());
      const { validatedProducts, totalProductPriceInCents } = productsResult.getValue();

      // ── 3. Aplicar descuento, agregar tarifas y validar mínimo Wompi ────
      const amountsResult = await this.amountsCalculator.calculate(
        totalProductPriceInCents,
        dto.discountCode,
      );
      if (amountsResult.isFailure) return Result.fail(amountsResult.getError());
      const amounts = amountsResult.getValue();

      // ── 4. Obtener tokens de aceptación de Wompi ────────────────────────
      const acceptanceToken = await this.wompiIntegrationService.getAcceptanceToken();
      const personalAuthToken = await this.wompiIntegrationService.getPersonalAuthToken();

      // ── 5. Generar referencia única y firma de integridad ───────────────
      const reference = `PAY-${randomUUID()}`;
      const signature = this.wompiIntegrationService.calculateIntegritySignature(
        reference,
        amounts.totalAmountInCents,
        'COP',
      );

      // ── 6. Guardar el pago inicial como PENDING en BD ───────────────────
      const savedPaymentResult = await this.paymentRepository.create(
        Payment.create({
          id: randomUUID(),
          reference,
          customerId: customer.id,
          products: validatedProducts,
          productPriceInCents: amounts.totalProductPriceInCents,
          baseFeeInCents: amounts.baseFeeInCents,
          deliveryFeeInCents: amounts.deliveryFeeInCents,
          discountAmountInCents: amounts.discountAmountInCents,
          totalAmountInCents: amounts.totalAmountInCents,
          currency: 'COP',
          installments: dto.installments ?? 1,
          cardToken: dto.cardToken,
          discountCodeId: amounts.discountCodeId,
        }),
      );
      if (savedPaymentResult.isFailure) return Result.fail(savedPaymentResult.getError());
      const savedPayment = savedPaymentResult.getValue();

      // ── 7. Crear la transacción en Wompi ────────────────────────────────
      try {
        const wompiResponse = await this.wompiApiClient.createTransaction({
          acceptance_token: acceptanceToken,
          accept_personal_auth: personalAuthToken,
          amount_in_cents: amounts.totalAmountInCents,
          currency: 'COP',
          customer_email: customer.email,
          reference,
          signature,
          payment_method: {
            type: 'CARD',
            token: dto.cardToken,
            installments: dto.installments ?? 1,
            ...(dto.sandboxStatus && { sandbox_status: dto.sandboxStatus }),
          } as WompiPaymentMethod,
          customer_data: { full_name: customer.fullName, phone_number: customer.phone },
          shipping_address: {
            address_line_1: customer.address,
            country: customer.country,
            region: customer.city,
            city: customer.city,
            name: customer.fullName,
            phone_number: customer.phone,
            postal_code: customer.postalCode,
          },
        });

        // ── 8. Polling exponencial si Wompi devuelve PENDING ─────────────
        let wompiStatus = wompiResponse.data.status as WompiTransactionStatus;
        const wompiTransactionId = wompiResponse.data.id;

        if (wompiStatus === WompiTransactionStatus.PENDING) {
          wompiStatus = await this.wompiPoller.pollUntilResolved(wompiTransactionId);
        }

        // ── 9. Persistir el estado final en BD ───────────────────────────
        const internalStatus =
          this.wompiIntegrationService.mapWompiStatusToTransactionStatus(wompiStatus);

        const updateResult = await this.paymentRepository.update(
          savedPayment.updateStatus(internalStatus, wompiTransactionId, {
            initialStatus: wompiResponse.data.status,
            resolvedStatus: wompiStatus,
          }),
        );
        if (updateResult.isFailure) return Result.fail(updateResult.getError());
        const finalPayment = updateResult.getValue();

        // ── 10. Gestionar stock según el resultado ────────────────────────
        await this.stockTransition.handleTransition(TransactionStatus.PENDING, finalPayment);

        this.logger.log(
          `Pago ${finalPayment.id} — estado: ${finalPayment.status}, wompiId: ${finalPayment.wompiTransactionId}`,
        );

        return Result.ok(PaymentResponseDto.fromEntity(finalPayment));
      } catch (wompiError) {
        // Si Wompi falla, marcar el pago como ERROR para trazabilidad
        await this.paymentRepository.update(
          savedPayment.updateStatus(
            TransactionStatus.ERROR,
            undefined,
            undefined,
            `Error Wompi: ${wompiError.message}`,
          ),
        );
        return Result.fail(
          new Error(`Error al procesar el pago en Wompi: ${wompiError.message}`),
        );
      }
    } catch (error) {
      this.logger.error(`Error inesperado: ${error.message}`);
      return Result.fail(new Error(`Error al procesar el pago: ${error.message}`));
    }
  }
}
