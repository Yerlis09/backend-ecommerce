import { Injectable, Logger } from '@nestjs/common';

import { WompiApiClient } from '../../../transactions/infrastructure/clients/wompi-api.client';
import { WompiTransactionStatus } from '../../../transactions/domain/interfaces/wompi-api.interface';

/**
 * WompiTransactionPoller
 *
 * Responsabilidad única: consultar el estado de una transacción en Wompi
 * con backoff exponencial hasta obtener un estado distinto a PENDING
 * o hasta agotar el número máximo de intentos.
 *
 * Tabla de esperas (con initialDelayMs = 500):
 *   Intento 1 →  500 ms
 *   Intento 2 → 1 000 ms
 *   Intento 3 → 2 000 ms
 *   Intento 4 → 4 000 ms
 *   Intento 5 → 8 000 ms
 */
@Injectable()
export class WompiTransactionPoller {
  private readonly logger = new Logger(WompiTransactionPoller.name);

  constructor(private readonly wompiApiClient: WompiApiClient) {}

  async pollUntilResolved(
    wompiTransactionId: string,
    initialDelayMs = 500,
    maxAttempts = 5,
  ): Promise<WompiTransactionStatus> {
    let lastStatus: WompiTransactionStatus = WompiTransactionStatus.PENDING;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const delayMs = initialDelayMs * Math.pow(2, attempt - 1);

      this.logger.log(
        `Polling intento ${attempt}/${maxAttempts} — espera ${delayMs} ms (tx: ${wompiTransactionId})`,
      );

      await new Promise((resolve) => setTimeout(resolve, delayMs));

      try {
        const response = await this.wompiApiClient.getTransaction(wompiTransactionId);
        lastStatus = response.data.status as WompiTransactionStatus;

        if (lastStatus !== WompiTransactionStatus.PENDING) {
          this.logger.log(`Estado resuelto en intento ${attempt}: ${lastStatus}`);
          return lastStatus;
        }

        this.logger.log(`Intento ${attempt}: transacción sigue en PENDING...`);
      } catch (error) {
        this.logger.warn(
          `Intento ${attempt} fallido: ${error.message}. ` +
            (attempt < maxAttempts ? 'Reintentando...' : 'Intentos agotados.'),
        );
      }
    }

    this.logger.warn(
      `Polling agotado (${maxAttempts} intentos). ` +
        `La transacción ${wompiTransactionId} permanece en PENDING. ` +
        `El webhook actualizará el estado cuando Wompi resuelva.`,
    );

    return lastStatus;
  }
}
