import { Test, TestingModule } from '@nestjs/testing';
import { CustomerResolverService } from './customer-resolver.service';
import { ICustomerRepository, CUSTOMER_REPOSITORY } from '../../../customers/domain/ports/customer.repository.port';
import { Customer } from '../../../customers/domain/entities/customer.entity';
import { Result } from 'src/shared/results';
import { CustomerCheckoutDto } from '../dtos/create-payment.dto';

describe('CustomerResolverService', () => {
  let service: CustomerResolverService;
  let customerRepository: jest.Mocked<ICustomerRepository>;

  const mockDate = new Date('2024-01-01T00:00:00Z');

  const mockCustomer = new Customer(
    'cust-123',
    'juan@example.com',
    'Juan Pérez',
    '+573001234567',
    'Calle 123',
    'Bogotá',
    'CO',
    '110111',
    mockDate,
    mockDate,
  );

  const mockDto: CustomerCheckoutDto = {
    email: 'juan@example.com',
    fullName: 'Juan Pérez',
    phone: '+573001234567',
    address: 'Calle 123',
    city: 'Bogotá',
    country: 'CO',
    postalCode: '110111',
  };

  beforeEach(async () => {
    const mockRepository: Partial<jest.Mocked<ICustomerRepository>> = {
      existsByEmail: jest.fn(),
      findByEmail: jest.fn(),
      create: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomerResolverService,
        {
          provide: CUSTOMER_REPOSITORY,
          useValue: mockRepository,
        },
      ],
    }).compile();

    service = module.get<CustomerResolverService>(CustomerResolverService);
    customerRepository = module.get(CUSTOMER_REPOSITORY);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('resolve', () => {
    it('should return existing customer when found by email', async () => {
      customerRepository.existsByEmail.mockResolvedValue(Result.ok(true));
      customerRepository.findByEmail.mockResolvedValue(Result.ok(mockCustomer));

      const result = await service.resolve(mockDto);

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().email).toBe('juan@example.com');
      expect(customerRepository.create).not.toHaveBeenCalled();
    });

    it('should create a new customer when not found by email', async () => {
      customerRepository.existsByEmail.mockResolvedValue(Result.ok(false));
      customerRepository.create.mockResolvedValue(Result.ok(mockCustomer));

      const result = await service.resolve(mockDto);

      expect(result.isSuccess).toBe(true);
      expect(customerRepository.create).toHaveBeenCalledTimes(1);
      expect(customerRepository.findByEmail).not.toHaveBeenCalled();
    });

    it('should return failure when existsByEmail fails', async () => {
      customerRepository.existsByEmail.mockResolvedValue(
        Result.fail(new Error('DB error')),
      );

      const result = await service.resolve(mockDto);

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toBe('DB error');
    });

    it('should return failure when create fails for new customer', async () => {
      customerRepository.existsByEmail.mockResolvedValue(Result.ok(false));
      customerRepository.create.mockResolvedValue(
        Result.fail(new Error('Create failed')),
      );

      const result = await service.resolve(mockDto);

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toBe('Create failed');
    });

    it('should use empty string as postalCode when not provided', async () => {
      const dtoWithoutPostal: CustomerCheckoutDto = { ...mockDto, postalCode: undefined };
      customerRepository.existsByEmail.mockResolvedValue(Result.ok(false));
      customerRepository.create.mockImplementation(async (c) => Result.ok(c));

      await service.resolve(dtoWithoutPostal);

      const createdCustomer = customerRepository.create.mock.calls[0][0];
      expect(createdCustomer.postalCode).toBe('');
    });

    it('should pass all customer data when creating a new customer', async () => {
      customerRepository.existsByEmail.mockResolvedValue(Result.ok(false));
      customerRepository.create.mockImplementation(async (c) => Result.ok(c));

      await service.resolve(mockDto);

      const createdCustomer = customerRepository.create.mock.calls[0][0];
      expect(createdCustomer.email).toBe('juan@example.com');
      expect(createdCustomer.fullName).toBe('Juan Pérez');
      expect(createdCustomer.phone).toBe('+573001234567');
    });
  });
});
