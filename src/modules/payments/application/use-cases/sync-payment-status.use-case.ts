import { Inject, Injectable, Logger } from '@nestjs/common';

import { Result } from 'src/shared/results';
import {
  type IPaymentRepository,
  PAYMENT_REPOSITORY,
} from '../../domain/ports/payment.repository.port';
import { PaymentResponseDto } from '../dtos/payment-response.dto';
import { StockTransitionService } from '../payment-processing/stock-transition.service';

import { WompiApiClient } from '../../../transactions/infrastructure/clients/wompi-api.client';
import { WompiIntegrationService } from '../../../transactions/application/services/wompi-integration.service';
import { WompiTransactionStatus } from '../../../transactions/domain/interfaces/wompi-api.interface';

/**
 * SyncPaymentStatusUseCase
 *
 * Consulta el estado actual de una transacción en la API de Wompi
 * y sincroniza el registro local. Útil cuando el webhook no está
 * configurado o para verificar manualmente un pago en PENDING.
 *
 * Endpoint: POST /api/v1/payments/:id/sync
 */
@Injectable()
export class SyncPaymentStatusUseCase {
  private readonly logger = new Logger(SyncPaymentStatusUseCase.name);

  constructor(
    @Inject(PAYMENT_REPOSITORY)
    private readonly paymentRepository: IPaymentRepository,

    private readonly wompiApiClient: WompiApiClient,
    private readonly wompiIntegrationService: WompiIntegrationService,
    private readonly stockTransition: StockTransitionService,
  ) {}

  async execute(paymentId: string): Promise<Result<PaymentResponseDto, Error>> {
    // ── 1. Cargar el pago y validar que sea sincronizable ───────────────
    const paymentResult = await this.paymentRepository.findById(paymentId);
    if (paymentResult.isFailure) {
      return Result.fail(new Error(`Pago no encontrado: ${paymentId}`));
    }

    const payment = paymentResult.getValue();

    if (!payment.wompiTransactionId) {
      return Result.fail(
        new Error(
          `El pago ${paymentId} no tiene ID de transacción Wompi. ` +
            `Es posible que no llegó a procesarse en Wompi.`,
        ),
      );
    }

    // ── 2. Si ya está en estado final, no hay nada que sincronizar ──────
    if (payment.isFinal()) {
      this.logger.log(`Pago ${paymentId} en estado final (${payment.status}), sin cambios`);
      return Result.ok(PaymentResponseDto.fromEntity(payment));
    }

    // ── 3. Consultar el estado actual en la API de Wompi ────────────────
    let wompiResponse: Awaited<ReturnType<typeof this.wompiApiClient.getTransaction>>;
    try {
      wompiResponse = await this.wompiApiClient.getTransaction(payment.wompiTransactionId);
    } catch (error) {
      return Result.fail(new Error(`Error al consultar Wompi: ${error.message}`));
    }

    const wompiStatus = wompiResponse.data.status as WompiTransactionStatus;
    const newStatus =
      this.wompiIntegrationService.mapWompiStatusToTransactionStatus(wompiStatus);

    this.logger.log(`Wompi: ${wompiStatus} → estado interno: ${newStatus}`);

    // ── 4. Si el estado no cambió, retornar sin modificar la BD ─────────
    if (newStatus === payment.status) {
      this.logger.log(`Sin cambios (${payment.status})`);
      return Result.ok(PaymentResponseDto.fromEntity(payment));
    }

    // ── 5. Persistir el nuevo estado ────────────────────────────────────
    const previousStatus = payment.status;
    const updateResult = await this.paymentRepository.update(
      payment.updateStatus(newStatus, payment.wompiTransactionId, {
        syncedAt: new Date().toISOString(),
        wompiStatus,
        wompiStatusMessage: wompiResponse.data.status_message,
      }),
    );
    if (updateResult.isFailure) return Result.fail(updateResult.getError());
    const finalPayment = updateResult.getValue();

    this.logger.log(`Pago ${paymentId}: ${previousStatus} → ${finalPayment.status}`);

    // ── 6. Gestionar stock según la transición ──────────────────────────
    await this.stockTransition.handleTransition(previousStatus, finalPayment);

    return Result.ok(PaymentResponseDto.fromEntity(finalPayment));
  }
}
