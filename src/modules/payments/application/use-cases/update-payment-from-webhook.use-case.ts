import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { Result } from 'src/shared/results';
import {
  type IPaymentRepository,
  PAYMENT_REPOSITORY,
} from '../../domain/ports/payment.repository.port';
import { PaymentResponseDto } from '../dtos/payment-response.dto';
import { StockTransitionService } from '../payment-processing/stock-transition.service';

import { WompiIntegrationService } from '../../../transactions/application/services/wompi-integration.service';
import {
  type WompiWebhookEvent,
  WompiTransactionStatus,
} from '../../../transactions/domain/interfaces/wompi-api.interface';

/**
 * UpdatePaymentFromWebhookUseCase
 *
 * Procesa los eventos enviados por Wompi vía webhook.
 * Verifica la firma del evento, busca el pago por referencia,
 * actualiza su estado y gestiona el stock según la transición.
 *
 * Endpoint: POST /api/v1/payments/webhook
 */
@Injectable()
export class UpdatePaymentFromWebhookUseCase {
  private readonly logger = new Logger(UpdatePaymentFromWebhookUseCase.name);

  constructor(
    @Inject(PAYMENT_REPOSITORY)
    private readonly paymentRepository: IPaymentRepository,

    private readonly wompiIntegrationService: WompiIntegrationService,
    private readonly stockTransition: StockTransitionService,
    private readonly configService: ConfigService,
  ) {}

  async execute(
    event: WompiWebhookEvent,
    checksum?: string,
  ): Promise<Result<PaymentResponseDto | null, Error>> {
    // ── 1. Verificar la firma del evento para asegurar autenticidad ─────
    const eventsKey = this.configService.get<string>('wompi.eventsKey');

    if (eventsKey && checksum) {
      const isValid = this.wompiIntegrationService.verifyWebhookSignature(
        checksum,
        event,
        eventsKey,
      );
      if (!isValid) {
        this.logger.error('Firma del webhook inválida');
        return Result.fail(new Error('Firma del webhook inválida'));
      }
    }

    // ── 2. Solo procesamos eventos de tipo transaction.updated ───────────
    if (event.event !== 'transaction.updated') {
      this.logger.log(`Evento ignorado: ${event.event}`);
      return Result.ok(null);
    }

    const { reference, status, id: wompiTransactionId } = event.data.transaction;

    this.logger.log(
      `Webhook recibido — referencia: ${reference}, wompiId: ${wompiTransactionId}, estado: ${status}`,
    );

    // ── 3. Buscar el pago local por la referencia del evento ─────────────
    const paymentResult = await this.paymentRepository.findByReference(reference);

    if (paymentResult.isFailure) {
      this.logger.warn(
        `Referencia ${reference} no encontrada — puede ser evento de otra fuente`,
      );
      return Result.ok(null);
    }

    const payment = paymentResult.getValue();

    // ── 4. Ignorar si el pago ya está en un estado final (idempotencia) ─
    if (payment.isFinal()) {
      this.logger.log(`Pago ${payment.id} ya en estado final (${payment.status}), ignorado`);
      return Result.ok(PaymentResponseDto.fromEntity(payment));
    }

    // ── 5. Actualizar el estado del pago en BD ───────────────────────────
    const previousStatus = payment.status;
    const newStatus = this.wompiIntegrationService.mapWompiStatusToTransactionStatus(
      status as WompiTransactionStatus,
    );

    const updateResult = await this.paymentRepository.update(
      payment.updateStatus(newStatus, wompiTransactionId, {
        wompiEvent: event.event,
        finalizedAt: event.data.transaction.finalized_at,
        sentAt: event.sent_at,
      }),
    );
    if (updateResult.isFailure) return Result.fail(updateResult.getError());
    const finalPayment = updateResult.getValue();

    this.logger.log(`Pago ${finalPayment.id}: ${previousStatus} → ${finalPayment.status}`);

    // ── 6. Gestionar stock según la transición de estado ─────────────────
    await this.stockTransition.handleTransition(previousStatus, finalPayment);

    return Result.ok(PaymentResponseDto.fromEntity(finalPayment));
  }
}
