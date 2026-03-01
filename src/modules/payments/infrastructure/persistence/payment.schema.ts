import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { TransactionStatus } from '../../../transactions/domain/enums/transaction-status.enum';
import { CustomerSchema } from '../../../customers/infrastructure/persistence/customer.schema';
import { DiscountCodeSchema } from '../../../products/infrastructure/persistence/discount-code.schema';
import { PaymentProduct } from '../../domain/entities/payment.entity';

@Entity('payments')
export class PaymentSchema {
  @PrimaryColumn('varchar', { length: 36 })
  id: string;

  @Column('varchar', { length: 100, unique: true })
  reference: string;

  // ── Relación con Customer ──────────────────────────────────────────────
  @ManyToOne(() => CustomerSchema, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'customerId' })
  customer: CustomerSchema;

  @Column({ nullable: false })
  customerId: string;

  // ── Lista de productos (JSON) ──────────────────────────────────────────
  // Nullable para compatibilidad con filas anteriores al cambio de schema.
  // Nuevos pagos siempre tendrán el array con al menos un elemento.
  @Column('simple-json', { nullable: true })
  products: PaymentProduct[] | null;

  // ── Relación con DiscountCode (nullable) ───────────────────────────────
  @ManyToOne(() => DiscountCodeSchema, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'discountCodeId' })
  discountCode?: DiscountCodeSchema;

  @Column({ nullable: true })
  discountCodeId?: string;

  // ── Wompi ──────────────────────────────────────────────────────────────
  @Column('varchar', { length: 100, nullable: true })
  wompiTransactionId?: string;

  @Column({
    type: 'varchar',
    length: 20,
    default: TransactionStatus.PENDING,
  })
  status: TransactionStatus;

  // ── Montos en centavos ─────────────────────────────────────────────────
  // productPriceInCents = suma de (precio × cantidad) de todos los productos
  @Column('bigint')
  productPriceInCents: number;

  @Column('bigint')
  baseFeeInCents: number;

  @Column('bigint')
  deliveryFeeInCents: number;

  @Column('bigint', { default: 0 })
  discountAmountInCents: number;

  @Column('bigint')
  totalAmountInCents: number;

  // ── Detalles del pago ──────────────────────────────────────────────────
  @Column('varchar', { length: 3, default: 'COP' })
  currency: string;

  @Column('int', { default: 1 })
  installments: number;

  @Column('varchar', { length: 255 })
  cardToken: string;

  @Column('text', { nullable: true })
  errorMessage?: string;

  @Column('simple-json', { nullable: true })
  wompiResponse?: Record<string, any>;

  // ── Timestamps ─────────────────────────────────────────────────────────
  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
