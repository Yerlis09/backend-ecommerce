import { Test, TestingModule } from '@nestjs/testing';
import { WompiTokensController } from './wompi-tokens.controller';
import { WompiIntegrationService } from '../../application/services/wompi-integration.service';
import { WompiApiClient } from '../clients/wompi-api.client';

describe('WompiTokensController', () => {
  let controller: WompiTokensController;
  let wompiIntegrationService: jest.Mocked<WompiIntegrationService>;
  let wompiApiClient: jest.Mocked<WompiApiClient>;

  const mockMerchantData = {
    presigned_acceptance: {
      acceptance_token: 'acceptance-token-123',
      permalink: 'https://wompi.co/acceptance/link',
    },
    presigned_personal_data_auth: {
      acceptance_token: 'personal-auth-token-123',
      permalink: 'https://wompi.co/personal-auth/link',
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [WompiTokensController],
      providers: [
        {
          provide: WompiIntegrationService,
          useValue: { getMerchantData: jest.fn() },
        },
        {
          provide: WompiApiClient,
          useValue: { tokenizeCard: jest.fn() },
        },
      ],
    }).compile();

    controller = module.get<WompiTokensController>(WompiTokensController);
    wompiIntegrationService = module.get(WompiIntegrationService);
    wompiApiClient = module.get(WompiApiClient);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getAcceptanceTokens', () => {
    it('should return acceptance tokens successfully', async () => {
      wompiIntegrationService.getMerchantData.mockResolvedValue(mockMerchantData as any);

      const result = await controller.getAcceptanceTokens();

      expect(result).toEqual({
        acceptanceToken: 'acceptance-token-123',
        acceptPersonalAuth: 'personal-auth-token-123',
        permalinks: {
          acceptance: 'https://wompi.co/acceptance/link',
          personalAuth: 'https://wompi.co/personal-auth/link',
        },
      });
      expect(wompiIntegrationService.getMerchantData).toHaveBeenCalled();
    });

    it('should pass through errors from wompi service', async () => {
      wompiIntegrationService.getMerchantData.mockRejectedValue(
        new Error('Wompi service unavailable'),
      );

      await expect(controller.getAcceptanceTokens()).rejects.toThrow('Wompi service unavailable');
    });
  });

  describe('tokenizeCard', () => {
    const cardDto = {
      number: '4242424242424242',
      cvc: '123',
      exp_month: '08',
      exp_year: '28',
      card_holder: 'Juan Pérez',
    };

    it('should tokenize a card and return token data', async () => {
      wompiApiClient.tokenizeCard.mockResolvedValue({
        data: { id: 'tok_test_abc123', brand: 'VISA', last_four: '4242' },
      });

      const result = await controller.tokenizeCard(cardDto);

      expect(result).toEqual({
        token: 'tok_test_abc123',
        brand: 'VISA',
        lastFour: '4242',
      });
      expect(wompiApiClient.tokenizeCard).toHaveBeenCalledWith(cardDto);
    });

    it('should pass through errors from wompi api client', async () => {
      wompiApiClient.tokenizeCard.mockRejectedValue(new Error('Card declined'));

      await expect(controller.tokenizeCard(cardDto)).rejects.toThrow('Card declined');
    });
  });
});
