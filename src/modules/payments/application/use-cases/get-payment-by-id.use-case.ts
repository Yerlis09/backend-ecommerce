import { Inject, Injectable, Logger } from '@nestjs/common';
import { Result } from 'src/shared/results';
import {
  type IPaymentRepository,
  PAYMENT_REPOSITORY,
} from '../../domain/ports/payment.repository.port';
import { PaymentResponseDto } from '../dtos/payment-response.dto';

@Injectable()
export class GetPaymentByIdUseCase {
  private readonly logger = new Logger(GetPaymentByIdUseCase.name);

  constructor(
    @Inject(PAYMENT_REPOSITORY)
    private readonly paymentRepository: IPaymentRepository,
  ) {}

  async execute(id: string): Promise<Result<PaymentResponseDto, Error>> {
    if (!id) {
      return Result.fail(new Error('El ID del pago es requerido'));
    }

    this.logger.log(`Buscando pago con ID: ${id}`);
    const result = await this.paymentRepository.findById(id);

    if (result.isFailure) return Result.fail(result.getError());

    return Result.ok(PaymentResponseDto.fromEntity(result.getValue()));
  }
}
