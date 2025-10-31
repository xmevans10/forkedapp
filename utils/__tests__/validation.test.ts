/**
 * Unit tests for recipe validation and sanitization
 * Tests edge cases for missing/malformed data
 */

// Mock telemetry to prevent dynamic import errors
jest.mock('@utils/telemetry', () => ({
  logTelemetry: jest.fn().mockResolvedValue(undefined),
}));

import { sanitizeRecipe, validateRecipe } from '../validation';

describe('sanitizeRecipe', () => {
  it('derives prompt from title when missing', () => {
    const raw = { title: 'Pasta Carbonara', ingredients: [], steps: [] };
    const sanitized = sanitizeRecipe(raw);
    expect(sanitized.prompt).toBe('Pasta Carbonara');
  });

  it('uses fallback when both title and prompt missing', () => {
    const raw = { title: '', ingredients: [], steps: [] };
    const sanitized = sanitizeRecipe(raw);
    expect(sanitized.prompt).toBe('User-generated recipe');
  });

  it('uses fallback when title is only whitespace', () => {
    const raw = { title: '   ', ingredients: [], steps: [] };
    const sanitized = sanitizeRecipe(raw);
    // After trimming, title becomes empty, so it defaults to 'Untitled Recipe'
    // Then prompt derives from that
    expect(sanitized.prompt).toBe('Untitled Recipe');
  });

  it('preserves existing prompt', () => {
    const raw = { title: 'Test', prompt: 'Make pasta', ingredients: [], steps: [] };
    const sanitized = sanitizeRecipe(raw);
    expect(sanitized.prompt).toBe('Make pasta');
  });

  it('trims whitespace from prompt', () => {
    const raw = { title: 'Test', prompt: '  Make pasta  ', ingredients: [], steps: [] };
    const sanitized = sanitizeRecipe(raw);
    // Check if trimmed
    expect(sanitized.prompt.trim()).toBe(sanitized.prompt);
  });

  it('handles null ingredients array', () => {
    const raw = { title: 'Test', ingredients: null, steps: [] };
    const sanitized = sanitizeRecipe(raw);
    expect(Array.isArray(sanitized.ingredients)).toBe(true);
    expect(sanitized.ingredients).toEqual([]);
  });

  it('handles null steps array', () => {
    const raw = { title: 'Test', ingredients: [], steps: null };
    const sanitized = sanitizeRecipe(raw);
    expect(Array.isArray(sanitized.steps)).toBe(true);
    expect(sanitized.steps).toEqual([]);
  });

  it('filters out empty ingredients', () => {
    const raw = { 
      title: 'Test', 
      ingredients: [
        { amount: '1 cup', item: 'flour' },
        null,
        { amount: '', item: '' },
        { amount: '2', item: 'eggs' }
      ],
      steps: []
    };
    const sanitized = sanitizeRecipe(raw);
    expect(sanitized.ingredients).toHaveLength(2);
    expect(sanitized.ingredients[0].name).toBe('flour');
    expect(sanitized.ingredients[1].name).toBe('eggs');
  });

  it('filters out empty steps', () => {
    const raw = { 
      title: 'Test', 
      ingredients: [],
      steps: ['Mix ingredients', '', null, 'Bake', '   ']
    };
    const sanitized = sanitizeRecipe(raw);
    expect(sanitized.steps).toHaveLength(2);
    expect(sanitized.steps).toEqual(['Mix ingredients', 'Bake']);
  });

  it('handles invalid difficulty', () => {
    const raw = { 
      title: 'Test', 
      ingredients: [],
      steps: [],
      difficulty: 'super-hard' // invalid
    };
    const sanitized = sanitizeRecipe(raw);
    expect(sanitized.difficulty).toBe('medium');
  });

  // Phase 1: New tests for ingredient normalization
  it('normalizes legacy {item} format to {name}', () => {
    const raw = { 
      title: 'Test', 
      ingredients: [
        { amount: '1 cup', item: 'flour' },
        { amount: '2', item: 'eggs' }
      ],
      steps: []
    };
    const sanitized = sanitizeRecipe(raw);
    expect(sanitized.ingredients).toHaveLength(2);
    expect(sanitized.ingredients[0].name).toBe('flour');
    expect(sanitized.ingredients[0].amount).toBe('1 cup');
    expect(sanitized.ingredients[1].name).toBe('eggs');
  });

  it('handles empty string ingredient names with fallback', () => {
    const raw = { 
      title: 'Test', 
      ingredients: [
        { name: '', amount: '1 cup', unit: 'cup' },
        { name: '   ', amount: '2 tbsp' }, // whitespace only
        { amount: '1 lb' } // no name at all
      ],
      steps: []
    };
    const sanitized = sanitizeRecipe(raw);
    expect(sanitized.ingredients).toHaveLength(3);
    expect(sanitized.ingredients[0].name).toBe('ingredient');
    expect(sanitized.ingredients[1].name).toBe('ingredient');
    expect(sanitized.ingredients[2].name).toBe('ingredient');
  });

  it('handles mixed valid and invalid ingredient entries', () => {
    const raw = { 
      title: 'Test', 
      ingredients: [
        { name: 'flour', amount: '1 cup', unit: 'cup' }, // valid
        null, // invalid
        { name: 'eggs', amount: '2' }, // valid
        '', // invalid string
        { amount: '1 lb' }, // missing name, should get fallback
        { name: 'salt', amount: '1 tsp', unit: 'tsp' } // valid
      ],
      steps: []
    };
    const sanitized = sanitizeRecipe(raw);
    // null and empty string filtered out, but missing name gets fallback
    expect(sanitized.ingredients).toHaveLength(4);
    expect(sanitized.ingredients[0].name).toBe('flour');
    expect(sanitized.ingredients[1].name).toBe('eggs');
    expect(sanitized.ingredients[2].name).toBe('ingredient'); // fallback
    expect(sanitized.ingredients[3].name).toBe('salt');
  });

  it('preserves unit field when normalizing', () => {
    const raw = { 
      title: 'Test', 
      ingredients: [
        { name: 'flour', amount: '2', unit: 'cups' },
        { item: 'sugar', amount: '1', unit: 'cup' }, // legacy with unit
        { name: 'salt', amount: '1', unit: 'tsp' }
      ],
      steps: []
    };
    const sanitized = sanitizeRecipe(raw);
    expect(sanitized.ingredients[0].unit).toBe('cups');
    expect(sanitized.ingredients[1].unit).toBe('cup');
    expect(sanitized.ingredients[2].unit).toBe('tsp');
  });

  it('handles string ingredients (converts to object)', () => {
    const raw = { 
      title: 'Test', 
      ingredients: ['flour', 'eggs', ''],
      steps: []
    };
    const sanitized = sanitizeRecipe(raw);
    expect(sanitized.ingredients).toHaveLength(2); // empty string filtered
    expect(sanitized.ingredients[0]).toEqual({ name: 'flour', amount: '', unit: undefined });
    expect(sanitized.ingredients[1]).toEqual({ name: 'eggs', amount: '', unit: undefined });
  });

  it('handles undefined ingredients array', () => {
    const raw = { 
      title: 'Test', 
      ingredients: undefined,
      steps: []
    };
    const sanitized = sanitizeRecipe(raw);
    expect(Array.isArray(sanitized.ingredients)).toBe(true);
    expect(sanitized.ingredients).toEqual([]);
  });
});

describe('validateRecipe', () => {
  it('passes validation after sanitization for missing prompt', () => {
    const raw = { title: 'Tacos', ingredients: [], steps: [] };
    const result = validateRecipe(raw);
    expect(result.valid).toBe(true);
    expect(result.recipe?.prompt).toBeTruthy();
    expect(result.recipe?.prompt).toBe('Tacos');
  });

  it('passes validation with complete data', () => {
    const raw = { 
      title: 'Pasta', 
      prompt: 'Make pasta',
      description: 'Delicious pasta',
      ingredients: [{ amount: '1 lb', item: 'pasta' }],
      steps: ['Boil water', 'Cook pasta']
    };
    const result = validateRecipe(raw);
    expect(result.valid).toBe(true);
    expect(result.recipe).toBeDefined();
  });

  it('returns errors for completely invalid data', () => {
    const raw = null;
    const result = validateRecipe(raw);
    expect(result.valid).toBe(false);
    expect(result.errors).toBeDefined();
    expect(result.errors!.length).toBeGreaterThan(0);
  });

  it('sanitizes and validates empty arrays', () => {
    const raw = { 
      title: 'Test Recipe',
      ingredients: null,
      steps: null
    };
    const result = validateRecipe(raw);
    expect(result.valid).toBe(true);
    expect(result.recipe?.ingredients).toEqual([]);
    expect(result.recipe?.steps).toEqual([]);
  });

  it('derives prompt from title during validation', () => {
    const raw = { 
      title: 'Chicken Soup',
      // no prompt provided
      ingredients: [],
      steps: []
    };
    const result = validateRecipe(raw);
    expect(result.valid).toBe(true);
    expect(result.recipe?.prompt).toBe('Chicken Soup');
  });

  it('uses fallback prompt when title is empty', () => {
    const raw = { 
      title: '',
      ingredients: [],
      steps: []
    };
    const result = validateRecipe(raw);
    expect(result.valid).toBe(true);
    expect(result.recipe?.prompt).toBe('User-generated recipe');
    expect(result.recipe?.title).toBe('Untitled Recipe');
  });
});

