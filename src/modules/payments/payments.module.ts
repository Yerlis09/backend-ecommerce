import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';

import { PaymentSchema } from './infrastructure/persistence/payment.schema';
import { PaymentController } from './infrastructure/controllers/payment.controller';
import { PaymentRepositoryAdapter } from './infrastructure/adapters/payment.repository.adapter';
import { PAYMENT_REPOSITORY } from './domain/ports/payment.repository.port';

// ── Servicios de soporte del flujo de pago (payment-processing/) ──────────────
import { CustomerResolverService } from './application/payment-processing/customer-resolver.service';
import { ProductValidatorService } from './application/payment-processing/product-validator.service';
import { AmountsCalculatorService } from './application/payment-processing/amounts-calculator.service';
import { WompiTransactionPoller } from './application/payment-processing/wompi-transaction.poller';
import { StockTransitionService } from './application/payment-processing/stock-transition.service';

// ── Casos de uso (use-cases/) ─────────────────────────────────────────────────
import { ProcessPaymentUseCase } from './application/use-cases/process-payment.use-case';
import { SyncPaymentStatusUseCase } from './application/use-cases/sync-payment-status.use-case';
import { GetPaymentByIdUseCase } from './application/use-cases/get-payment-by-id.use-case';
import { GetPaymentsByCustomerUseCase } from './application/use-cases/get-payments-by-customer.use-case';
import { UpdatePaymentFromWebhookUseCase } from './application/use-cases/update-payment-from-webhook.use-case';

// ── Módulos externos ──────────────────────────────────────────────────────────
import { CustomerModule } from '../customers/customer.module';
import { ProductsModule } from '../products/products.module';
import { TransactionsModule } from '../transactions/transactions.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([PaymentSchema]),
    ConfigModule,
    CustomerModule,
    ProductsModule,
    TransactionsModule,
  ],
  controllers: [PaymentController],
  providers: [
    // Repositorio
    { provide: PAYMENT_REPOSITORY, useClass: PaymentRepositoryAdapter },

    // Servicios de soporte — lógica específica de cada paso del flujo
    CustomerResolverService,
    ProductValidatorService,
    AmountsCalculatorService,
    WompiTransactionPoller,
    StockTransitionService,

    // Casos de uso — orquestación del flujo completo
    ProcessPaymentUseCase,
    SyncPaymentStatusUseCase,
    GetPaymentByIdUseCase,
    GetPaymentsByCustomerUseCase,
    UpdatePaymentFromWebhookUseCase,
  ],
})
export class PaymentsModule {}
