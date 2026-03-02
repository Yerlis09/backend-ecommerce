import { Price } from './price.value.object';

describe('Price Value Object', () => {
  describe('create', () => {
    it('should create a price with a valid integer value', () => {
      const price = Price.create(100);

      expect(price).toBeDefined();
      expect(price.getValue()).toBe(100);
    });

    it('should create a price with 1 decimal place', () => {
      const price = Price.create(99.9);

      expect(price.getValue()).toBe(99.9);
    });

    it('should create a price with 2 decimal places', () => {
      const price = Price.create(99.99);

      expect(price.getValue()).toBe(99.99);
    });

    it('should create a price with value 0', () => {
      const price = Price.create(0);

      expect(price.getValue()).toBe(0);
    });

    it('should create a price with a large value', () => {
      const price = Price.create(1000000);

      expect(price.getValue()).toBe(1000000);
    });

    it('should throw when price is negative', () => {
      expect(() => Price.create(-1)).toThrow('Price cannot be negative');
    });

    it('should throw when price is -0.01', () => {
      expect(() => Price.create(-0.01)).toThrow('Price cannot be negative');
    });

    it('should throw when price has 3 decimal places', () => {
      expect(() => Price.create(99.999)).toThrow('Price can have at most 2 decimal places');
    });

    it('should throw when price has more than 2 decimal places', () => {
      expect(() => Price.create(10.123)).toThrow('Price can have at most 2 decimal places');
    });

    it('should not throw for exactly 2 decimal places (e.g. 99.99)', () => {
      expect(() => Price.create(99.99)).not.toThrow();
    });
  });

  describe('getValue', () => {
    it('should return the exact value used in creation', () => {
      expect(Price.create(49.95).getValue()).toBe(49.95);
      expect(Price.create(0).getValue()).toBe(0);
      expect(Price.create(1500).getValue()).toBe(1500);
    });
  });
});
