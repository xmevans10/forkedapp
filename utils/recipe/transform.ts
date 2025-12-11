import { type RecipeImageVariant } from './imageSelector';

/**
 * Recipe Transformation Utilities
 * Shared helpers for recipe data normalization and transformation
 */

/**
 * Safely coerce value to string with fallback
 * Used across components to handle malformed recipe data
 */
export function ensureString(value: unknown, fallback: string, _context: string): string {
  if (typeof value === 'string') {
    return value;
  }
  if (value === null || value === undefined) {
    return fallback;
  }
  return String(value);
}

/**
 * Safely parse JSON arrays from unknown values
 * Handles string, already-parsed, and malformed inputs
 */
export function parseJsonArraySafe(value: unknown, context: string): unknown[] | null {
  if (Array.isArray(value)) {
    return value;
  }
  
  if (typeof value === 'string' && value.trim().length > 0) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed;
      } else {
        return null;
      }
    } catch (error) {
      console.error(`[RecipeTransform] ${context}: Failed to parse JSON:`, error, 'Value:', value.substring(0, 100));
      return null;
    }
  }
  
  return null;
}

/**
 * Safely coerce value to array, handling null/undefined
 */
export function safeArray<T = unknown>(value: unknown): T[] {
  if (Array.isArray(value)) {
    return value as T[];
  }
  return [];
}

/**
 * Coerce value to number with fallback
 */
export function coerceNumber(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return fallback;
}

/**
 * Normalize ingredient object
 * Ensures consistent structure with required fields
 */
export function normalizeIngredient(ing: any): { name: string; amount: string; unit?: string } {
  return {
    name: ensureString(ing?.name || 'ingredient', 'ingredient', 'ingredient.name').trim() || 'ingredient',
    amount: ensureString(ing?.amount || '', '', 'ingredient.amount').trim(),
    unit: ensureString(ing?.unit || '', '', 'ingredient.unit').trim() || undefined,
  };
}

/**
 * Normalize cooking step
 * Handles both string and object formats
 */
export function normalizeStep(step: any, idx: number): { step: number; instruction: string; duration?: number } {
  let instruction = '';
  
  if (typeof step === 'string') {
    instruction = step.trim();
  } else if (step && typeof step === 'object') {
    instruction = ensureString(step.instruction ?? step.text ?? '', '', `step[${idx}]`).trim();
  } else if (step !== null && step !== undefined) {
    instruction = ensureString(step, '', `step[${idx}]`).trim();
  }
  
  let duration: number | undefined;
  if (step?.duration !== undefined) {
    const coerced = coerceNumber(step.duration, NaN);
    duration = Number.isFinite(coerced) ? coerced : undefined;
  }

  return {
    step: idx + 1,
    instruction,
    duration,
  };
}

/**
 * Ensure every listed ingredient is referenced in the step text.
 * Adds a final reminder step for any ingredients that never appear.
 * Idempotent: will not duplicate the reminder if already present.
 */
export function ensureStepsCoverIngredients(
  steps: Array<string | { instruction?: string; text?: string }> | null | undefined,
  ingredients: Array<{ name?: string; item?: string; amount?: string; unit?: string }> | null | undefined
): string[] {
  const normalizedSteps = safeArray(steps)
    .map((step, idx) => {
      if (typeof step === 'string') {
        return step.trim();
      }
      if (step && typeof step === 'object') {
        const text = ensureString(step.instruction ?? (step as any).text ?? '', '', `step[${idx}]`).trim();
        return text;
      }
      return '';
    })
    .filter(Boolean);

  const normalizedIngredients = safeArray(ingredients)
    .map((ing) => {
      const name = ensureString(ing?.name ?? ing?.item ?? '', '', 'ingredient.name').trim();
      const amount = ensureString(ing?.amount ?? '', '', 'ingredient.amount').trim();
      const unit = ensureString(ing?.unit ?? '', '', 'ingredient.unit').trim();
      return { name, amount, unit };
    })
    .filter((ing) => ing.name.length > 0);

  if (normalizedIngredients.length === 0) {
    return normalizedSteps;
  }

  const lowerStepTexts = normalizedSteps.map((step) => step.toLowerCase());
  const alreadyHasReminder = lowerStepTexts.some((step) =>
    step.startsWith('use remaining ingredients:')
  );

  const missingIngredients = normalizedIngredients
    .filter(({ name }) => name && !lowerStepTexts.some((step) => step.includes(name.toLowerCase())))
    .map(({ name, amount, unit }) => [amount, unit, name].filter(Boolean).join(' ').trim())
    .filter(Boolean);

  if (missingIngredients.length === 0 || alreadyHasReminder) {
    return normalizedSteps;
  }

  normalizedSteps.push(`Use remaining ingredients: ${missingIngredients.join(', ')}`);
  return normalizedSteps;
}

/**
 * Normalize image variants by coercing fields and dropping empties.
 */
export function normalizeImageVariants(value: unknown): RecipeImageVariant[] {
  const variants = safeArray<any>(value).map((item) => ({
    archetypeId: ensureString(
      item?.archetypeId ?? item?.id ?? '',
      '',
      'imageVariants.archetypeId'
    ) as RecipeImageVariant['archetypeId'],
    prompt: ensureString(item?.prompt ?? '', '', 'imageVariants.prompt'),
    url: ensureString(item?.url ?? item?.imageUrl ?? '', '', 'imageVariants.url') || undefined,
  }));

  return variants.filter((variant) => Boolean(variant.archetypeId) || Boolean(variant.url));
}
