import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Result } from 'src/shared/results';
import { Payment } from '../../domain/entities/payment.entity';
import { IPaymentRepository } from '../../domain/ports/payment.repository.port';
import { PaymentSchema } from '../persistence/payment.schema';
import { PaymentMapper } from '../persistence/payment.mapper';

@Injectable()
export class PaymentRepositoryAdapter implements IPaymentRepository {
  private readonly logger = new Logger(PaymentRepositoryAdapter.name);

  constructor(
    @InjectRepository(PaymentSchema)
    private readonly repository: Repository<PaymentSchema>,
  ) {}

  async create(payment: Payment): Promise<Result<Payment, Error>> {
    try {
      const schema = this.repository.create(PaymentMapper.toSchema(payment) as PaymentSchema);
      const saved = await this.repository.save(schema);
      return Result.ok(PaymentMapper.toDomain(saved));
    } catch (error) {
      this.logger.error(`Failed to create payment: ${error.message}`);
      return Result.fail(new Error(`Failed to create payment: ${error.message}`));
    }
  }

  async findById(id: string): Promise<Result<Payment, Error>> {
    try {
      const schema = await this.repository.findOne({ where: { id } });
      if (!schema) {
        return Result.fail(new Error(`Pago con id ${id} no encontrado`));
      }
      return Result.ok(PaymentMapper.toDomain(schema));
    } catch (error) {
      this.logger.error(`Failed to find payment by id: ${error.message}`);
      return Result.fail(new Error(`Failed to find payment: ${error.message}`));
    }
  }

  async update(payment: Payment): Promise<Result<Payment, Error>> {
    try {
      await this.repository.update(payment.id, PaymentMapper.toSchema(payment));
      return await this.findById(payment.id);
    } catch (error) {
      this.logger.error(`Failed to update payment: ${error.message}`);
      return Result.fail(new Error(`Failed to update payment: ${error.message}`));
    }
  }

  async findByCustomerId(customerId: string): Promise<Result<Payment[], Error>> {
    try {
      const schemas = await this.repository.find({
        where: { customerId },
        order: { createdAt: 'DESC' },
      });
      return Result.ok(schemas.map(PaymentMapper.toDomain));
    } catch (error) {
      this.logger.error(`Failed to find payments by customer: ${error.message}`);
      return Result.fail(new Error(`Failed to find payments: ${error.message}`));
    }
  }

  async findByReference(reference: string): Promise<Result<Payment, Error>> {
    try {
      const schema = await this.repository.findOne({ where: { reference } });
      if (!schema) {
        return Result.fail(new Error(`Pago con referencia ${reference} no encontrado`));
      }
      return Result.ok(PaymentMapper.toDomain(schema));
    } catch (error) {
      this.logger.error(`Failed to find payment by reference: ${error.message}`);
      return Result.fail(new Error(`Failed to find payment: ${error.message}`));
    }
  }
}
