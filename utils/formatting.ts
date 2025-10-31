/**
 * Formatting utilities for recipe UI
 */

/**
 * Convert decimal multiplier to fraction string
 * @param value - The decimal multiplier (e.g., 0.5, 1.25)
 * @returns Formatted string (e.g., "½", "1¼")
 */
export function formatServingsMultiplier(value: number): string {
  const whole = Math.floor(value);
  const decimal = value - whole;

  if (decimal === 0) {
    return whole.toString();
  }

  // Map common decimals to fractions
  const fractionMap: Record<number, string> = {
    0.125: '⅛',
    0.25: '¼',
    0.333: '⅓',
    0.375: '⅜',
    0.5: '½',
    0.625: '⅝',
    0.667: '⅔',
    0.75: '¾',
    0.875: '⅞',
  };

  // Find closest match
  let closestFraction = '';
  let minDiff = Infinity;

  for (const [dec, frac] of Object.entries(fractionMap)) {
    const diff = Math.abs(decimal - parseFloat(dec));
    if (diff < minDiff) {
      minDiff = diff;
      closestFraction = frac;
    }
  }

  if (minDiff < 0.01 && closestFraction) {
    return whole > 0 ? `${whole}${closestFraction}` : closestFraction;
  }

  // Fallback to decimal with up to 2 decimal places
  return value.toFixed(2).replace(/\.?0+$/, '');
}

/**
 * Format like count with K/M suffix
 * @param count - The count number
 * @returns Formatted string (e.g., "12.4K", "1.5M")
 */
export function formatLikeCount(count: number): string {
  // Round to nearest integer first
  const rounded = Math.round(count);

  if (rounded < 1000) {
    return rounded.toString();
  }

  if (rounded < 1000000) {
    const thousands = rounded / 1000;
    return `${thousands.toFixed(1)}K`.replace(/\.0K/, 'K');
  }

  const millions = rounded / 1000000;
  return `${millions.toFixed(1)}M`.replace(/\.0M/, 'M');
}

/**
 * Scale ingredient quantity by multiplier
 * @param ingredient - The ingredient object or string
 * @param multiplier - The scaling multiplier
 * @returns Scaled ingredient with updated quantities
 */
export function scaleIngredientQuantity(
  ingredient: any,
  multiplier: number
): any {
  // Handle string ingredients (return as-is)
  if (typeof ingredient === 'string') return ingredient;
  
  // Handle object ingredients
  const amount = ingredient.amount || ingredient.quantity;
  if (typeof amount === 'number') {
    return {
      ...ingredient,
      amount: amount * multiplier,
      quantity: amount * multiplier,
    };
  }
  
  return ingredient;
}
