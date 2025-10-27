import { recipeTokens, mapToThemeColor } from '@constants/recipeTokens';

describe('recipeTokens', () => {
  it('should have all required color properties', () => {
    expect(recipeTokens.color).toHaveProperty('primary');
    expect(recipeTokens.color).toHaveProperty('primaryDark');
    expect(recipeTokens.color).toHaveProperty('text');
    expect(recipeTokens.color).toHaveProperty('subtext');
    expect(recipeTokens.color).toHaveProperty('surface');
    expect(recipeTokens.color).toHaveProperty('surfaceMuted');
    expect(recipeTokens.color).toHaveProperty('divider');
  });

  it('should have valid hex colors', () => {
    const hexColorRegex = /^#[0-9A-F]{6}$/i;
    Object.values(recipeTokens.color).forEach(color => {
      expect(color).toMatch(hexColorRegex);
    });
  });

  it('should have all required radius properties', () => {
    expect(recipeTokens.radius).toHaveProperty('sm');
    expect(recipeTokens.radius).toHaveProperty('md');
    expect(recipeTokens.radius).toHaveProperty('lg');
    expect(recipeTokens.radius).toHaveProperty('xl');
  });

  it('should have all required spacing properties', () => {
    expect(recipeTokens.spacing).toHaveProperty('xs');
    expect(recipeTokens.spacing).toHaveProperty('sm');
    expect(recipeTokens.spacing).toHaveProperty('md');
    expect(recipeTokens.spacing).toHaveProperty('lg');
    expect(recipeTokens.spacing).toHaveProperty('xl');
    expect(recipeTokens.spacing).toHaveProperty('xxl');
  });

  it('should have shadow properties', () => {
    expect(recipeTokens.shadow).toHaveProperty('card');
    expect(recipeTokens.shadow.card).toHaveProperty('shadowOpacity');
    expect(recipeTokens.shadow.card).toHaveProperty('shadowRadius');
    expect(recipeTokens.shadow.card).toHaveProperty('elevation');
  });

  it('should have valid shadow values', () => {
    expect(recipeTokens.shadow.card.shadowOpacity).toBeGreaterThanOrEqual(0);
    expect(recipeTokens.shadow.card.shadowOpacity).toBeLessThanOrEqual(1);
    expect(recipeTokens.shadow.card.shadowRadius).toBeGreaterThan(0);
    expect(recipeTokens.shadow.card.elevation).toBeGreaterThanOrEqual(0);
  });

  it('should map all colors to theme colors', () => {
    const recipeColors = Object.keys(recipeTokens.color);
    recipeColors.forEach(color => {
      expect(mapToThemeColor).toHaveProperty(color);
    });
  });
});
