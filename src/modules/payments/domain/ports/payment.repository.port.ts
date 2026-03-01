import { Result } from 'src/shared/results';
import { Payment } from '../entities/payment.entity';

export interface IPaymentRepository {
  create(payment: Payment): Promise<Result<Payment, Error>>;
  findById(id: string): Promise<Result<Payment, Error>>;
  update(payment: Payment): Promise<Result<Payment, Error>>;
  findByCustomerId(customerId: string): Promise<Result<Payment[], Error>>;
  findByReference(reference: string): Promise<Result<Payment, Error>>;
}

export const PAYMENT_REPOSITORY = Symbol('IPaymentRepository');
