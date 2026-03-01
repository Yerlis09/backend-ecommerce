import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  NotFoundException,
  BadRequestException,
  UnauthorizedException,
  Logger,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';

import { CreatePaymentDto } from '../../application/dtos/create-payment.dto';
import { ProcessPaymentUseCase } from '../../application/use-cases/process-payment.use-case';
import { SyncPaymentStatusUseCase } from '../../application/use-cases/sync-payment-status.use-case';
import { GetPaymentByIdUseCase } from '../../application/use-cases/get-payment-by-id.use-case';
import { GetPaymentsByCustomerUseCase } from '../../application/use-cases/get-payments-by-customer.use-case';
import { UpdatePaymentFromWebhookUseCase } from '../../application/use-cases/update-payment-from-webhook.use-case';
import { type WompiWebhookEvent } from '../../../transactions/domain/interfaces/wompi-api.interface';

@ApiTags('Payments')
@Controller('payments')
export class PaymentController {
  private readonly logger = new Logger(PaymentController.name);

  constructor(
    private readonly processPaymentUseCase: ProcessPaymentUseCase,
    private readonly getPaymentByIdUseCase: GetPaymentByIdUseCase,
    private readonly getPaymentsByCustomerUseCase: GetPaymentsByCustomerUseCase,
    private readonly updatePaymentFromWebhookUseCase: UpdatePaymentFromWebhookUseCase,
    private readonly syncPaymentStatusUseCase: SyncPaymentStatusUseCase,
  ) {}

  @Post()
  @ApiOperation({
    summary: 'Procesar un pago completo a través de Wompi',
    description:
      'Recibe los datos del cliente, producto y token de tarjeta. ' +
      'Calcula montos, crea la transacción en Wompi y persiste el resultado.',
  })
  async processPayment(@Body() dto: CreatePaymentDto) {
    const result = await this.processPaymentUseCase.execute(dto);
    if (result.isFailure) {
      throw new BadRequestException(result.getError().message);
    }
    return result.getValue();
  }

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Webhook de Wompi para actualizar estado de pagos',
    description:
      'Recibe eventos de Wompi (transaction.updated). ' +
      'Actualiza el estado del pago, descuenta stock si fue APROBADO ' +
      'y restaura stock si fue RECHAZADO/ANULADO. ' +
      'Configura esta URL en el dashboard de Wompi: POST /api/v1/payments/webhook',
  })
  async handleWompiWebhook(
    @Req() req: Request,
    @Body() body: WompiWebhookEvent,
    @Headers('x-event-checksum') checksum?: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      const rawBody = (req as any).rawBody as string | undefined;
      const event: WompiWebhookEvent = rawBody ? JSON.parse(rawBody) : body;

      this.logger.log(
        `Webhook recibido — evento: ${event.event}, transacción: ${event.data?.transaction?.id}`,
      );

      const result = await this.updatePaymentFromWebhookUseCase.execute(event, checksum);

      if (result.isFailure) {
        const error = result.getError();
        if (error.message.includes('firma')) {
          throw new UnauthorizedException(error.message);
        }
        throw new BadRequestException(error.message);
      }

      const payment = result.getValue();
      return {
        success: true,
        message: payment
          ? `Pago actualizado a estado: ${payment.status}`
          : 'Evento procesado (sin acción requerida)',
      };
    } catch (error) {
      this.logger.error(`Error procesando webhook: ${error.message}`);
      if (
        error instanceof UnauthorizedException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      throw new BadRequestException(`Error al procesar webhook: ${error.message}`);
    }
  }

  @Get('customer/:email')
  @ApiOperation({ summary: 'Obtener todos los pagos de un cliente por email' })
  @ApiParam({ name: 'email', description: 'Email del cliente', example: 'juan@ejemplo.com' })
  async getPaymentsByCustomer(@Param('email') email: string) {
    const result = await this.getPaymentsByCustomerUseCase.execute(email);
    if (result.isFailure) {
      throw new NotFoundException(result.getError().message);
    }
    return result.getValue();
  }

  @Post(':id/sync')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Sincronizar estado de un pago consultando Wompi directamente',
    description:
      'Consulta el estado actual de la transacción en Wompi y actualiza el registro local. ' +
      'Útil para pagos en estado PENDING cuando no hay webhook configurado. ' +
      'Gestiona stock automáticamente según la transición de estado.',
  })
  @ApiParam({ name: 'id', description: 'ID del pago local', example: '550e8400-e29b-41d4-a716-446655440000' })
  async syncPaymentStatus(@Param('id') id: string) {
    const result = await this.syncPaymentStatusUseCase.execute(id);
    if (result.isFailure) {
      throw new BadRequestException(result.getError().message);
    }
    return result.getValue();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener un pago por su ID' })
  @ApiParam({ name: 'id', description: 'ID del pago', example: '550e8400-e29b-41d4-a716-446655440000' })
  async getPaymentById(@Param('id') id: string) {
    const result = await this.getPaymentByIdUseCase.execute(id);
    if (result.isFailure) {
      throw new NotFoundException(result.getError().message);
    }
    return result.getValue();
  }
}
