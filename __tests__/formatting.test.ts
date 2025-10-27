import { formatServingsMultiplier, formatLikeCount } from '@utils/formatting';

describe('formatServingsMultiplier', () => {
  it('should convert 0.5 to ½', () => {
    expect(formatServingsMultiplier(0.5)).toBe('½');
  });

  it('should convert 1.25 to 1¼', () => {
    expect(formatServingsMultiplier(1.25)).toBe('1¼');
  });

  it('should convert 1.5 to 1½', () => {
    expect(formatServingsMultiplier(1.5)).toBe('1½');
  });

  it('should convert 0.75 to ¾', () => {
    expect(formatServingsMultiplier(0.75)).toBe('¾');
  });

  it('should convert whole numbers correctly', () => {
    expect(formatServingsMultiplier(2)).toBe('2');
    expect(formatServingsMultiplier(4)).toBe('4');
    expect(formatServingsMultiplier(8)).toBe('8');
  });

  it('should handle 0.333 as ⅓', () => {
    expect(formatServingsMultiplier(0.333)).toBe('⅓');
  });

  it('should handle 0.667 as ⅔', () => {
    expect(formatServingsMultiplier(0.667)).toBe('⅔');
  });

  it('should fallback to decimal for uncommon values', () => {
    const result = formatServingsMultiplier(0.123);
    expect(result).toMatch(/^\d+(\.\d+)?$/);
  });
});

describe('formatLikeCount', () => {
  it('should format thousands', () => {
    expect(formatLikeCount(1000)).toBe('1K');
    expect(formatLikeCount(12400)).toBe('12.4K');
    expect(formatLikeCount(50000)).toBe('50K');
    expect(formatLikeCount(999999)).toBe('1000K'); // Rounds up
  });

  it('should format millions', () => {
    expect(formatLikeCount(1000000)).toBe('1M');
    expect(formatLikeCount(1500000)).toBe('1.5M');
    expect(formatLikeCount(2500000)).toBe('2.5M');
  });

  it('should not format numbers less than 1000', () => {
    expect(formatLikeCount(0)).toBe('0');
    expect(formatLikeCount(1)).toBe('1');
    expect(formatLikeCount(100)).toBe('100');
    expect(formatLikeCount(999)).toBe('999');
  });

  it('should handle edge cases', () => {
    expect(formatLikeCount(0)).toBe('0');
    expect(formatLikeCount(10.5)).toBe('11'); // Rounds up
  });
});
