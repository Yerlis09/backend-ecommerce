import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { WompiApiClient } from './wompi-api.client';

// Mock axios at the module level
const mockAxiosInstance = {
  get: jest.fn(),
  post: jest.fn(),
  interceptors: {
    request: { use: jest.fn() },
    response: { use: jest.fn() },
  },
};

jest.mock('axios', () => ({
  create: jest.fn(() => mockAxiosInstance),
}));

describe('WompiApiClient', () => {
  let client: WompiApiClient;
  let configService: jest.Mocked<ConfigService>;

  const mockMerchantData = {
    id: 'merchant-123',
    name: 'Test Merchant',
    email: 'merchant@example.com',
    active: true,
    presigned_acceptance: {
      acceptance_token: 'tok_acceptance_123',
      permalink: 'https://wompi.co/terms',
      type: 'END_USER_POLICY',
    },
  };

  const mockTransactionResponse = {
    data: {
      id: 'wompi-txn-123',
      status: 'PENDING',
      reference: 'REF-001',
      amount_in_cents: 100000,
      currency: 'COP',
      customer_email: 'buyer@example.com',
      payment_method_type: 'CARD',
      created_at: '2024-01-01T00:00:00Z',
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    // Re-register interceptors mock for each test
    mockAxiosInstance.interceptors.request.use.mockImplementation((fn) => fn);
    mockAxiosInstance.interceptors.response.use.mockImplementation((fn) => fn);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WompiApiClient,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              const config: Record<string, string> = {
                'wompi.baseUrl': 'https://api-sandbox.co.uat.wompi.dev/v1',
                'wompi.publicKey': 'pub_test_abc123',
                'wompi.privateKey': 'prv_test_xyz789',
              };
              return config[key];
            }),
          },
        },
      ],
    }).compile();

    client = module.get<WompiApiClient>(WompiApiClient);
    configService = module.get(ConfigService);
  });

  it('should be defined', () => {
    expect(client).toBeDefined();
  });

  describe('getMerchantData', () => {
    it('should return merchant data successfully', async () => {
      mockAxiosInstance.get.mockResolvedValue({ status: 200, data: { data: mockMerchantData } });

      const result = await client.getMerchantData();

      expect(result).toEqual(mockMerchantData);
      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/merchants/pub_test_abc123');
    });

    it('should throw when API call fails', async () => {
      const error = new Error('Network error');
      mockAxiosInstance.get.mockRejectedValue(error);

      await expect(client.getMerchantData()).rejects.toThrow('Failed to fetch merchant data');
    });

    it('should include original error message in thrown error', async () => {
      mockAxiosInstance.get.mockRejectedValue(new Error('Connection timeout'));

      await expect(client.getMerchantData()).rejects.toThrow('Connection timeout');
    });
  });

  describe('createTransaction', () => {
    const mockRequest = {
      amount_in_cents: 100000,
      currency: 'COP',
      customer_email: 'buyer@example.com',
      reference: 'REF-001',
      payment_method: {
        type: 'CARD',
        token: 'tok_card_123',
        installments: 1,
      },
      redirect_url: 'https://example.com/redirect',
      acceptance_token: 'tok_acceptance_123',
    };

    it('should create a transaction successfully', async () => {
      mockAxiosInstance.post.mockResolvedValue({ data: mockTransactionResponse });

      const result = await client.createTransaction(mockRequest);

      expect(result).toEqual(mockTransactionResponse);
      expect(mockAxiosInstance.post).toHaveBeenCalledWith('/transactions', mockRequest);
    });

    it('should throw when transaction creation fails', async () => {
      const error = new Error('Invalid card');
      mockAxiosInstance.post.mockRejectedValue(error);

      await expect(client.createTransaction(mockRequest)).rejects.toThrow(
        'Failed to create transaction in Wompi',
      );
    });

    it('should include Wompi error reason in thrown error when available', async () => {
      const error = {
        message: 'Bad Request',
        response: { data: { error: { reason: 'CARD_DECLINED' } } },
      };
      mockAxiosInstance.post.mockRejectedValue(error);

      await expect(client.createTransaction(mockRequest)).rejects.toThrow('CARD_DECLINED');
    });
  });

  describe('getTransaction', () => {
    it('should return transaction data successfully', async () => {
      mockAxiosInstance.get.mockResolvedValue({ data: mockTransactionResponse });

      const result = await client.getTransaction('wompi-txn-123');

      expect(result).toEqual(mockTransactionResponse);
      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/transactions/wompi-txn-123');
    });

    it('should throw when transaction is not found', async () => {
      mockAxiosInstance.get.mockRejectedValue(new Error('Not found'));

      await expect(client.getTransaction('non-existent')).rejects.toThrow(
        'Failed to fetch transaction from Wompi',
      );
    });
  });

  describe('tokenizeCard', () => {
    const cardData = {
      number: '4111111111111111',
      cvc: '123',
      exp_month: '12',
      exp_year: '29',
      card_holder: 'John Doe',
    };

    it('should tokenize a card successfully', async () => {
      const mockTokenResponse = { data: 'tok_card_abc123', status: 'CREATED' };
      mockAxiosInstance.post.mockResolvedValue({ data: mockTokenResponse });

      const result = await client.tokenizeCard(cardData);

      expect(result).toEqual(mockTokenResponse);
      expect(mockAxiosInstance.post).toHaveBeenCalledWith(
        '/tokens/cards',
        cardData,
        expect.objectContaining({
          headers: { Authorization: 'Bearer pub_test_abc123' },
        }),
      );
    });

    it('should throw when card tokenization fails', async () => {
      mockAxiosInstance.post.mockRejectedValue(new Error('Invalid card number'));

      await expect(client.tokenizeCard(cardData)).rejects.toThrow('Failed to tokenize card');
    });

    it('should include Wompi reason in error when available', async () => {
      const error = {
        message: 'Unprocessable',
        response: { data: { error: { reason: 'INVALID_CARD_NUMBER' } } },
      };
      mockAxiosInstance.post.mockRejectedValue(error);

      await expect(client.tokenizeCard(cardData)).rejects.toThrow('INVALID_CARD_NUMBER');
    });
  });

  describe('checkPaymentStatus', () => {
    it('should return success status when transaction is found', async () => {
      mockAxiosInstance.get.mockResolvedValue({
        data: { data: { id: 'txn-123', status: 'APPROVED' } },
      });

      const result = await client.checkPaymentStatus('txn-123');

      expect(result.success).toBe(true);
      expect(result.status).toBe('APPROVED');
      expect(result.data).toBeDefined();
    });

    it('should return success=false with ERROR status when API fails', async () => {
      mockAxiosInstance.get.mockRejectedValue(new Error('Network error'));

      const result = await client.checkPaymentStatus('txn-123');

      expect(result.success).toBe(false);
      expect(result.status).toBe('ERROR');
    });

    it('should return error response data when available', async () => {
      const error = {
        message: 'Server error',
        response: { data: { message: 'Internal server error' } },
      };
      mockAxiosInstance.get.mockRejectedValue(error);

      const result = await client.checkPaymentStatus('txn-123');

      expect(result.success).toBe(false);
      expect(result.data).toEqual({ message: 'Internal server error' });
    });

    it('should return null data when no response data is available', async () => {
      mockAxiosInstance.get.mockRejectedValue(new Error('Connection refused'));

      const result = await client.checkPaymentStatus('txn-123');

      expect(result.data).toBeNull();
    });

    it('should call the correct endpoint', async () => {
      mockAxiosInstance.get.mockResolvedValue({
        data: { data: { id: 'txn-456', status: 'PENDING' } },
      });

      await client.checkPaymentStatus('txn-456');

      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/transactions/txn-456');
    });
  });
});
