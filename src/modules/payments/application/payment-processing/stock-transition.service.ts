import { Injectable, Logger } from '@nestjs/common';

import { Payment } from '../../domain/entities/payment.entity';
import { StockManagerService } from '../../../products/application/services/stock-manager.service';
import { TransactionStatus } from '../../../transactions/domain/enums/transaction-status.enum';

/**
 * StockTransitionService
 *
 * Responsabilidad única: gestionar el stock en función de la
 * transición de estado de un pago.
 *
 * Reglas:
 *   PENDING  → APPROVED               → descuenta stock (venta confirmada)
 *   APPROVED → DECLINED | ERROR | VOIDED → restaura stock (anulación)
 *   Cualquier otra transición         → sin acción sobre el stock
 */
@Injectable()
export class StockTransitionService {
  private readonly logger = new Logger(StockTransitionService.name);

  private readonly FAILED_STATUSES = [
    TransactionStatus.DECLINED,
    TransactionStatus.ERROR,
    TransactionStatus.VOIDED,
  ];

  constructor(private readonly stockManagerService: StockManagerService) {}

  async handleTransition(
    previousStatus: TransactionStatus,
    payment: Payment,
  ): Promise<void> {
    const stockItems = payment.products.map((p) => ({
      productId: p.productId,
      quantity: p.quantity,
    }));

    if (
      payment.status === TransactionStatus.APPROVED &&
      previousStatus === TransactionStatus.PENDING
    ) {
      await this.deductStock(payment.id, stockItems);
      return;
    }

    if (
      this.FAILED_STATUSES.includes(payment.status) &&
      previousStatus === TransactionStatus.APPROVED
    ) {
      await this.restoreStock(payment.id, stockItems);
    }
  }

  private async deductStock(
    paymentId: string,
    stockItems: { productId: string; quantity: number }[],
  ): Promise<void> {
    const result = await this.stockManagerService.deductStock(stockItems);

    if (result.isFailure) {
      this.logger.warn(
        `Pago ${paymentId} aprobado pero falló el descuento de stock: ${result.getError().message}`,
      );
    } else {
      this.logger.log(
        `Stock descontado para ${stockItems.length} producto(s) del pago ${paymentId}`,
      );
    }
  }

  private async restoreStock(
    paymentId: string,
    stockItems: { productId: string; quantity: number }[],
  ): Promise<void> {
    const result = await this.stockManagerService.restoreStock(stockItems);

    if (result.isFailure) {
      this.logger.warn(
        `No se pudo restaurar el stock del pago ${paymentId}: ${result.getError().message}`,
      );
    } else {
      this.logger.log(
        `Stock restaurado para ${stockItems.length} producto(s) del pago ${paymentId}`,
      );
    }
  }
}
