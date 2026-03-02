import { DiscountCode } from './discount-code.entity';

describe('DiscountCode Entity', () => {
  const mockDate = new Date('2024-01-01T00:00:00Z');

  describe('create', () => {
    it('should create a discount code with all properties', () => {
      const discountCode = DiscountCode.create({
        id: '550e8400-e29b-41d4-a716-446655440000',
        code: 'summer2024',
        discountPercentage: 15,
        createdAt: mockDate,
        updatedAt: mockDate,
      });

      expect(discountCode).toBeDefined();
      expect(discountCode.id).toBe('550e8400-e29b-41d4-a716-446655440000');
      expect(discountCode.discountPercentage).toBe(15);
      expect(discountCode.createdAt).toBe(mockDate);
      expect(discountCode.updatedAt).toBe(mockDate);
    });

    it('should normalize code to uppercase', () => {
      const discountCode = DiscountCode.create({
        id: 'test-id',
        code: 'summer2024',
        discountPercentage: 10,
      });

      expect(discountCode.code).toBe('SUMMER2024');
    });

    it('should keep uppercase code unchanged', () => {
      const discountCode = DiscountCode.create({
        id: 'test-id',
        code: 'WELCOME10',
        discountPercentage: 10,
      });

      expect(discountCode.code).toBe('WELCOME10');
    });

    it('should assign default dates when not provided', () => {
      const before = new Date();

      const discountCode = DiscountCode.create({
        id: 'test-id',
        code: 'NODATE',
        discountPercentage: 5,
      });

      const after = new Date();

      expect(discountCode.createdAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
      expect(discountCode.createdAt.getTime()).toBeLessThanOrEqual(after.getTime());
      expect(discountCode.updatedAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
    });

    it('should support 0% discount', () => {
      const discountCode = DiscountCode.create({
        id: 'test-id',
        code: 'ZERO',
        discountPercentage: 0,
      });

      expect(discountCode.discountPercentage).toBe(0);
    });

    it('should support 100% discount', () => {
      const discountCode = DiscountCode.create({
        id: 'test-id',
        code: 'FREE',
        discountPercentage: 100,
      });

      expect(discountCode.discountPercentage).toBe(100);
    });
  });

  describe('calculateDiscount', () => {
    it('should calculate 15% discount correctly', () => {
      const discountCode = DiscountCode.create({
        id: 'test-id',
        code: 'SAVE15',
        discountPercentage: 15,
      });

      const discount = discountCode.calculateDiscount(100000);

      expect(discount).toBe(15000);
    });

    it('should calculate 10% discount correctly', () => {
      const discountCode = DiscountCode.create({
        id: 'test-id',
        code: 'SAVE10',
        discountPercentage: 10,
      });

      expect(discountCode.calculateDiscount(50000)).toBe(5000);
    });

    it('should return 0 for 0% discount', () => {
      const discountCode = DiscountCode.create({
        id: 'test-id',
        code: 'ZERO',
        discountPercentage: 0,
      });

      expect(discountCode.calculateDiscount(100000)).toBe(0);
    });

    it('should return full amount for 100% discount', () => {
      const discountCode = DiscountCode.create({
        id: 'test-id',
        code: 'FREE',
        discountPercentage: 100,
      });

      expect(discountCode.calculateDiscount(100000)).toBe(100000);
    });

    it('should floor fractional cents', () => {
      const discountCode = DiscountCode.create({
        id: 'test-id',
        code: 'ODD',
        discountPercentage: 33,
      });

      // 100 * 33% = 33 (floor of 33.0)
      expect(discountCode.calculateDiscount(100)).toBe(33);
    });

    it('should handle zero subtotal', () => {
      const discountCode = DiscountCode.create({
        id: 'test-id',
        code: 'ANY',
        discountPercentage: 20,
      });

      expect(discountCode.calculateDiscount(0)).toBe(0);
    });
  });
});
