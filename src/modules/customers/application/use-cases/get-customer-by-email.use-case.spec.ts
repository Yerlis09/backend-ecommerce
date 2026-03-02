import { Test, TestingModule } from '@nestjs/testing';
import { GetCustomerByEmailUseCase } from './get-customer-by-email.use-case';
import { ICustomerRepository, CUSTOMER_REPOSITORY } from '../../domain/ports/customer.repository.port';
import { Customer } from '../../domain/entities/customer.entity';
import { Result } from 'src/shared/results';

describe('GetCustomerByEmailUseCase', () => {
  let useCase: GetCustomerByEmailUseCase;
  let repository: jest.Mocked<ICustomerRepository>;

  const mockDate = new Date('2024-01-01T00:00:00Z');

  const mockCustomer = new Customer(
    '550e8400-e29b-41d4-a716-446655440000',
    'john.doe@example.com',
    'John Doe',
    '+573001234567',
    'Calle 123',
    'Bogotá',
    'CO',
    '110111',
    mockDate,
    mockDate,
  );

  beforeEach(async () => {
    const mockRepository: Partial<jest.Mocked<ICustomerRepository>> = {
      findByEmail: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetCustomerByEmailUseCase,
        {
          provide: CUSTOMER_REPOSITORY,
          useValue: mockRepository,
        },
      ],
    }).compile();

    useCase = module.get<GetCustomerByEmailUseCase>(GetCustomerByEmailUseCase);
    repository = module.get(CUSTOMER_REPOSITORY);
  });

  it('should be defined', () => {
    expect(useCase).toBeDefined();
  });

  describe('execute', () => {
    it('should return a customer when found by email', async () => {
      repository.findByEmail.mockResolvedValue(Result.ok(mockCustomer));

      const result = await useCase.execute('john.doe@example.com');

      expect(result.isSuccess).toBe(true);
      expect(result.getValue().email).toBe('john.doe@example.com');
      expect(repository.findByEmail).toHaveBeenCalledWith('john.doe@example.com');
    });

    it('should return failure when customer is not found', async () => {
      repository.findByEmail.mockResolvedValue(
        Result.fail(new Error('Customer not found')),
      );

      const result = await useCase.execute('notfound@example.com');

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toBe('Customer not found');
    });

    it('should return failure when email format is invalid', async () => {
      const result = await useCase.execute('not-an-email');

      expect(result.isFailure).toBe(true);
      expect(repository.findByEmail).not.toHaveBeenCalled();
    });

    it('should return failure for empty string email', async () => {
      const result = await useCase.execute('');

      expect(result.isFailure).toBe(true);
      expect(repository.findByEmail).not.toHaveBeenCalled();
    });

    it('should return failure for email without domain', async () => {
      const result = await useCase.execute('user@');

      expect(result.isFailure).toBe(true);
      expect(repository.findByEmail).not.toHaveBeenCalled();
    });

    it('should return failure when repository throws an error', async () => {
      repository.findByEmail.mockResolvedValue(
        Result.fail(new Error('Database connection error')),
      );

      const result = await useCase.execute('valid@example.com');

      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toBe('Database connection error');
    });

    it('should call repository with the provided email', async () => {
      repository.findByEmail.mockResolvedValue(Result.ok(mockCustomer));

      await useCase.execute('JOHN.DOE@EXAMPLE.COM');

      expect(repository.findByEmail).toHaveBeenCalledTimes(1);
    });
  });
});
