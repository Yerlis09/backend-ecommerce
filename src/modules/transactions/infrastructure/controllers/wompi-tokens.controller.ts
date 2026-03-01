import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiProperty, ApiResponse, ApiTags } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { WompiIntegrationService } from '../../application/services/wompi-integration.service';
import { WompiApiClient } from '../clients/wompi-api.client';

export class TokenizeCardDto {
  @ApiProperty({ example: '4242424242424242', description: 'Número de la tarjeta' })
  @IsNotEmpty() @IsString() number: string;

  @ApiProperty({ example: '123', description: 'Código de seguridad' })
  @IsNotEmpty() @IsString() cvc: string;

  @ApiProperty({ example: '08', description: 'Mes de expiración (2 dígitos)' })
  @IsNotEmpty() @IsString() exp_month: string;

  @ApiProperty({ example: '28', description: 'Año de expiración (2 dígitos)' })
  @IsNotEmpty() @IsString() exp_year: string;

  @ApiProperty({ example: 'Juan Pérez', description: 'Nombre del tarjetahabiente' })
  @IsNotEmpty() @IsString() card_holder: string;
}

@ApiTags('wompi')
@Controller('wompi')
export class WompiTokensController {
  constructor(
    private readonly wompiIntegrationService: WompiIntegrationService,
    private readonly wompiApiClient: WompiApiClient,
  ) {}

  @Get('acceptance-tokens')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get Wompi acceptance tokens',
    description:
      'Returns the acceptance tokens required for creating transactions. These tokens indicate user consent for data processing.',
  })
  @ApiResponse({
    status: 200,
    description: 'Acceptance tokens retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        acceptanceToken: {
          type: 'string',
          example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
        },
        acceptPersonalAuth: {
          type: 'string',
          example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
        },
        permalinks: {
          type: 'object',
          properties: {
            acceptance: {
              type: 'string',
              example: 'https://wompi.co/acceptance/...',
            },
            personalAuth: {
              type: 'string',
              example: 'https://wompi.co/personal-auth/...',
            },
          },
        },
      },
    },
  })
  async getAcceptanceTokens(): Promise<{
    acceptanceToken: string;
    acceptPersonalAuth: string;
    permalinks: {
      acceptance: string;
      personalAuth: string;
    };
  }> {
    const merchantData = await this.wompiIntegrationService.getMerchantData();

    return {
      acceptanceToken: merchantData.presigned_acceptance.acceptance_token,
      acceptPersonalAuth:
        merchantData.presigned_personal_data_auth.acceptance_token,
      permalinks: {
        acceptance: merchantData.presigned_acceptance.permalink,
        personalAuth: merchantData.presigned_personal_data_auth.permalink,
      },
    };
  }

  @Post('tokenize-card')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Tokenizar una tarjeta de crédito/débito (sandbox)',
    description:
      'Genera un token de tarjeta en Wompi. Úsalo para obtener el cardToken antes de llamar a POST /payments. ' +
      'Tarjeta de prueba sandbox: 4242424242424242, CVC: 123, exp_month: 08, exp_year: 28.',
  })
  async tokenizeCard(@Body() dto: TokenizeCardDto): Promise<{ token: string; brand: string; lastFour: string }> {
    const result = await this.wompiApiClient.tokenizeCard(dto);
    return {
      token: result.data.id,
      brand: result.data.brand,
      lastFour: result.data.last_four,
    };
  }
}
