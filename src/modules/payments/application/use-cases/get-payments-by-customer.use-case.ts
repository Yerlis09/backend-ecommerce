import { Inject, Injectable, Logger } from '@nestjs/common';
import { Result } from 'src/shared/results';
import {
  type IPaymentRepository,
  PAYMENT_REPOSITORY,
} from '../../domain/ports/payment.repository.port';
import {
  type ICustomerRepository,
  CUSTOMER_REPOSITORY,
} from '../../../customers/domain/ports/customer.repository.port';
import { PaymentResponseDto } from '../dtos/payment-response.dto';

@Injectable()
export class GetPaymentsByCustomerUseCase {
  private readonly logger = new Logger(GetPaymentsByCustomerUseCase.name);

  constructor(
    @Inject(PAYMENT_REPOSITORY)
    private readonly paymentRepository: IPaymentRepository,

    @Inject(CUSTOMER_REPOSITORY)
    private readonly customerRepository: ICustomerRepository,
  ) {}

  async execute(email: string): Promise<Result<PaymentResponseDto[], Error>> {
    if (!email) {
      return Result.fail(new Error('El email del cliente es requerido'));
    }

    this.logger.log(`Buscando pagos del cliente: ${email}`);

    const customerResult = await this.customerRepository.findByEmail(email);
    if (customerResult.isFailure) {
      return Result.fail(new Error(`Cliente no encontrado con email: ${email}`));
    }

    const customer = customerResult.getValue();
    const paymentsResult = await this.paymentRepository.findByCustomerId(customer.id);

    if (paymentsResult.isFailure) return Result.fail(paymentsResult.getError());

    const dtos = paymentsResult.getValue().map(PaymentResponseDto.fromEntity);
    return Result.ok(dtos);
  }
}
