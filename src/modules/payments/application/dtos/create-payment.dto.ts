import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  Max,
  ArrayMinSize,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CustomerCheckoutDto {
  @ApiProperty({ description: 'Email del cliente', example: 'juan@ejemplo.com' })
  @IsNotEmpty({ message: 'El email es requerido' })
  @IsEmail({}, { message: 'Debe ser un email válido' })
  email: string;

  @ApiProperty({ description: 'Nombre completo del cliente', example: 'Juan Pérez' })
  @IsNotEmpty({ message: 'El nombre completo es requerido' })
  @IsString({ message: 'El nombre debe ser texto' })
  fullName: string;

  @ApiProperty({ description: 'Teléfono del cliente', example: '+573001234567' })
  @IsNotEmpty({ message: 'El teléfono es requerido' })
  @IsString({ message: 'El teléfono debe ser texto' })
  phone: string;

  @ApiProperty({ description: 'Dirección de entrega', example: 'Calle 123 #45-67' })
  @IsNotEmpty({ message: 'La dirección es requerida' })
  @IsString({ message: 'La dirección debe ser texto' })
  address: string;

  @ApiProperty({ description: 'Ciudad', example: 'Bogotá' })
  @IsNotEmpty({ message: 'La ciudad es requerida' })
  @IsString({ message: 'La ciudad debe ser texto' })
  city: string;

  @ApiProperty({ description: 'País (código ISO)', example: 'CO' })
  @IsNotEmpty({ message: 'El país es requerido' })
  @IsString({ message: 'El país debe ser texto' })
  country: string;

  @ApiPropertyOptional({ description: 'Código postal', example: '110111' })
  @IsOptional()
  @IsString({ message: 'El código postal debe ser texto' })
  postalCode?: string;
}

export class ProductItemDto {
  @ApiProperty({
    description: 'ID del producto',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsNotEmpty({ message: 'El ID del producto es requerido' })
  @IsUUID('4', { message: 'El ID del producto debe ser un UUID válido' })
  productId: string;

  @ApiProperty({
    description: 'Cantidad a comprar',
    example: 2,
    minimum: 1,
    maximum: 50,
  })
  @IsInt({ message: 'La cantidad debe ser un número entero' })
  @Min(1, { message: 'La cantidad mínima es 1' })
  @Max(50, { message: 'La cantidad máxima por producto es 50' })
  quantity: number;
}

export class CreatePaymentDto {
  @ApiProperty({
    description: 'Datos del cliente para el checkout',
    type: CustomerCheckoutDto,
  })
  @IsNotEmpty({ message: 'Los datos del cliente son requeridos' })
  @ValidateNested()
  @Type(() => CustomerCheckoutDto)
  customer: CustomerCheckoutDto;

  @ApiProperty({
    description: 'Lista de productos a comprar con sus cantidades',
    type: [ProductItemDto],
    example: [{ productId: '550e8400-e29b-41d4-a716-446655440000', quantity: 2 }],
  })
  @IsArray({ message: 'Los productos deben ser una lista' })
  @ArrayMinSize(1, { message: 'Debe incluir al menos un producto' })
  @ValidateNested({ each: true })
  @Type(() => ProductItemDto)
  products: ProductItemDto[];

  @ApiProperty({
    description: 'Token de la tarjeta obtenido desde Wompi en el frontend',
    example: 'tok_test_1234_aBcDeFgHiJkLmNoPqRsTuVwXyZ',
  })
  @IsNotEmpty({ message: 'El token de tarjeta es requerido' })
  @IsString({ message: 'El token de tarjeta debe ser texto' })
  cardToken: string;

  @ApiPropertyOptional({
    description: 'Número de cuotas (default: 1)',
    example: 1,
    minimum: 1,
  })
  @IsOptional()
  @IsInt({ message: 'Las cuotas deben ser un número entero' })
  @Min(1, { message: 'Mínimo 1 cuota' })
  installments?: number;

  @ApiPropertyOptional({
    description: 'Código de descuento (opcional)',
    example: 'PROMO10',
  })
  @IsOptional()
  @IsString({ message: 'El código de descuento debe ser texto' })
  discountCode?: string;

  @ApiPropertyOptional({
    description: 'Estado simulado para sandbox (solo entorno de pruebas)',
    example: 'APPROVED',
    enum: ['APPROVED', 'DECLINED', 'ERROR', 'PENDING'],
  })
  @IsOptional()
  @IsIn(['APPROVED', 'DECLINED', 'ERROR', 'PENDING'], {
    message: 'sandboxStatus debe ser APPROVED, DECLINED, ERROR o PENDING',
  })
  sandboxStatus?: 'APPROVED' | 'DECLINED' | 'ERROR' | 'PENDING';
}
