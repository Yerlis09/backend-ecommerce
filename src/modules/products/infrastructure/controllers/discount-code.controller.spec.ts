import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { DiscountCodeController } from './discount-code.controller';
import { CreateDiscountCodeUseCase } from '../../application/use-cases/create-discount-code.use-case';
import { ValidateDiscountCodeUseCase } from '../../application/use-cases/validate-discount-code.use-case';
import { GetAllDiscountCodesUseCase } from '../../application/use-cases/get-all-discount-codes.use-case';
import { DiscountCode } from '../../domain/entities/discount-code.entity';
import { Result } from 'src/shared/results';
import { CreateDiscountCodeDto } from '../../application/dtos/create-discount-code.dto';

describe('DiscountCodeController', () => {
  let controller: DiscountCodeController;
  let createUseCase: jest.Mocked<CreateDiscountCodeUseCase>;
  let validateUseCase: jest.Mocked<ValidateDiscountCodeUseCase>;
  let getAllUseCase: jest.Mocked<GetAllDiscountCodesUseCase>;

  const mockDate = new Date('2024-01-01T00:00:00Z');

  const mockDiscountCode = DiscountCode.create({
    id: '550e8400-e29b-41d4-a716-446655440000',
    code: 'WELCOME10',
    discountPercentage: 10,
    createdAt: mockDate,
    updatedAt: mockDate,
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DiscountCodeController],
      providers: [
        { provide: CreateDiscountCodeUseCase, useValue: { execute: jest.fn() } },
        { provide: ValidateDiscountCodeUseCase, useValue: { execute: jest.fn() } },
        { provide: GetAllDiscountCodesUseCase, useValue: { execute: jest.fn() } },
      ],
    }).compile();

    controller = module.get<DiscountCodeController>(DiscountCodeController);
    createUseCase = module.get(CreateDiscountCodeUseCase);
    validateUseCase = module.get(ValidateDiscountCodeUseCase);
    getAllUseCase = module.get(GetAllDiscountCodesUseCase);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('createDiscountCode', () => {
    const dto: CreateDiscountCodeDto = { code: 'WELCOME10', discountPercentage: 10 };

    it('should create a discount code and return the DTO', async () => {
      createUseCase.execute.mockResolvedValue(Result.ok(mockDiscountCode));

      const result = await controller.createDiscountCode(dto);

      expect(result.id).toBe(mockDiscountCode.id);
      expect(result.code).toBe('WELCOME10');
      expect(result.discountPercentage).toBe(10);
      expect(createUseCase.execute).toHaveBeenCalledWith(dto);
    });

    it('should throw BadRequestException when creation fails', async () => {
      createUseCase.execute.mockResolvedValue(
        Result.fail(new Error('Discount code "WELCOME10" already exists')),
      );

      await expect(controller.createDiscountCode(dto)).rejects.toThrow(BadRequestException);
      await expect(controller.createDiscountCode(dto)).rejects.toThrow('already exists');
    });
  });

  describe('getAllDiscountCodes', () => {
    it('should return all discount codes as DTOs', async () => {
      const codes = [
        mockDiscountCode,
        DiscountCode.create({ id: 'id-2', code: 'SUMMER20', discountPercentage: 20 }),
      ];
      getAllUseCase.execute.mockResolvedValue(Result.ok(codes));

      const result = await controller.getAllDiscountCodes();

      expect(result).toHaveLength(2);
      expect(result[0].code).toBe('WELCOME10');
      expect(result[1].code).toBe('SUMMER20');
    });

    it('should return empty array when no codes exist', async () => {
      getAllUseCase.execute.mockResolvedValue(Result.ok([]));

      const result = await controller.getAllDiscountCodes();

      expect(result).toHaveLength(0);
    });

    it('should throw BadRequestException when repository fails', async () => {
      getAllUseCase.execute.mockResolvedValue(
        Result.fail(new Error('Database error')),
      );

      await expect(controller.getAllDiscountCodes()).rejects.toThrow(BadRequestException);
    });
  });

  describe('validateDiscountCode', () => {
    it('should return valid=true with discount code when code is valid', async () => {
      validateUseCase.execute.mockResolvedValue(
        Result.ok({ valid: true, discountCode: mockDiscountCode, message: 'Discount code is valid' }),
      );

      const result = await controller.validateDiscountCode('WELCOME10');

      expect(result.valid).toBe(true);
      expect(result.discountCode).toBeDefined();
      expect(result.discountCode?.code).toBe('WELCOME10');
      expect(result.message).toBe('Discount code is valid');
    });

    it('should return valid=false with undefined discountCode when code is invalid', async () => {
      validateUseCase.execute.mockResolvedValue(
        Result.ok({ valid: false, message: 'Discount code not found' }),
      );

      const result = await controller.validateDiscountCode('INVALID');

      expect(result.valid).toBe(false);
      expect(result.discountCode).toBeUndefined();
      expect(result.message).toBe('Discount code not found');
    });

    it('should throw BadRequestException when use case returns failure', async () => {
      validateUseCase.execute.mockResolvedValue(
        Result.fail(new Error('Unexpected error')),
      );

      await expect(controller.validateDiscountCode('CODE')).rejects.toThrow(BadRequestException);
    });

    it('should call validateUseCase with the correct code', async () => {
      validateUseCase.execute.mockResolvedValue(
        Result.ok({ valid: false, message: 'Not found' }),
      );

      await controller.validateDiscountCode('TESTCODE');

      expect(validateUseCase.execute).toHaveBeenCalledWith('TESTCODE');
    });

    it('should return empty string message when message is undefined', async () => {
      validateUseCase.execute.mockResolvedValue(
        Result.ok({ valid: true, discountCode: mockDiscountCode }),
      );

      const result = await controller.validateDiscountCode('WELCOME10');

      expect(result.message).toBe('');
    });
  });
});
