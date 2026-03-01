import { Inject, Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';

import { Result } from 'src/shared/results';
import { Customer } from '../../../customers/domain/entities/customer.entity';
import {
  type ICustomerRepository,
  CUSTOMER_REPOSITORY,
} from '../../../customers/domain/ports/customer.repository.port';
import { CustomerCheckoutDto } from '../dtos/create-payment.dto';

/**
 * CustomerResolverService
 *
 * Responsabilidad única: resolver el cliente del checkout.
 * Si ya existe (por email) lo retorna; si no, lo crea automáticamente.
 */
@Injectable()
export class CustomerResolverService {
  private readonly logger = new Logger(CustomerResolverService.name);

  constructor(
    @Inject(CUSTOMER_REPOSITORY)
    private readonly customerRepository: ICustomerRepository,
  ) {}

  async resolve(dto: CustomerCheckoutDto): Promise<Result<Customer, Error>> {
    const existsResult = await this.customerRepository.existsByEmail(dto.email);
    if (existsResult.isFailure) return Result.fail(existsResult.getError());

    if (existsResult.getValue()) {
      this.logger.log(`Cliente existente: ${dto.email}`);
      return await this.customerRepository.findByEmail(dto.email);
    }

    this.logger.log(`Creando nuevo cliente: ${dto.email}`);
    const newCustomer = Customer.create(
      randomUUID(),
      dto.email,
      dto.fullName,
      dto.phone,
      dto.address,
      dto.city,
      dto.country,
      dto.postalCode ?? '',
    );

    return await this.customerRepository.create(newCustomer);
  }
}
