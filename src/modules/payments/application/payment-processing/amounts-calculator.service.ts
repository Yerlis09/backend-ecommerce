import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { Result } from 'src/shared/results';
import { type IDiscountCodeRepository } from '../../../products/domain/ports/discount-code.repository.port';
import { DISCOUNT_CODE_REPOSITORY } from '../../../products/domain/entities/discount-code.entity';

const WOMPI_MIN_AMOUNT_CENTS = 150_000; // $1,500 COP mínimo por transacción

export interface AmountsResult {
  totalProductPriceInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  discountAmountInCents: number;
  discountCodeId?: string;
  totalAmountInCents: number;
}

/**
 * AmountsCalculatorService
 *
 * Responsabilidad única: calcular los montos finales de un pago.
 * Aplica el código de descuento si se provee, agrega tarifas base
 * y de envío, y valida el monto mínimo requerido por Wompi ($1,500 COP).
 */
@Injectable()
export class AmountsCalculatorService {
  private readonly logger = new Logger(AmountsCalculatorService.name);

  constructor(
    @Inject(DISCOUNT_CODE_REPOSITORY)
    private readonly discountCodeRepository: IDiscountCodeRepository,

    private readonly configService: ConfigService,
  ) {}

  async calculate(
    totalProductPriceInCents: number,
    discountCode?: string,
  ): Promise<Result<AmountsResult, Error>> {
    const baseFeeInCents = this.configService.get<number>('app.baseFee') ?? 1000;
    const deliveryFeeInCents = this.configService.get<number>('app.deliveryFee') ?? 5000;

    let discountAmountInCents = 0;
    let discountCodeId: string | undefined;

    if (discountCode) {
      const discountResult = await this.discountCodeRepository.findByCode(
        discountCode.toUpperCase(),
      );

      if (discountResult.isFailure) {
        return Result.fail(
          new Error(`Código de descuento "${discountCode}" no válido`),
        );
      }

      const code = discountResult.getValue();
      discountAmountInCents = code.calculateDiscount(totalProductPriceInCents);
      discountCodeId = code.id;

      this.logger.log(
        `Descuento ${code.discountPercentage}% aplicado = ${discountAmountInCents} centavos`,
      );
    }

    const totalAmountInCents =
      totalProductPriceInCents + baseFeeInCents + deliveryFeeInCents - discountAmountInCents;

    if (totalAmountInCents < WOMPI_MIN_AMOUNT_CENTS) {
      return Result.fail(
        new Error(
          `El monto total ($${(totalAmountInCents / 100).toFixed(2)} COP) ` +
            `es menor al mínimo requerido por Wompi ($1,500 COP). ` +
            `Los productos deben sumar al menos $1,440 COP.`,
        ),
      );
    }

    this.logger.log(
      `Montos — productos: ${totalProductPriceInCents}, base: ${baseFeeInCents}, ` +
        `envío: ${deliveryFeeInCents}, descuento: ${discountAmountInCents}, total: ${totalAmountInCents}`,
    );

    return Result.ok({
      totalProductPriceInCents,
      baseFeeInCents,
      deliveryFeeInCents,
      discountAmountInCents,
      discountCodeId,
      totalAmountInCents,
    });
  }
}
