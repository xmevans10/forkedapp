import {
  ensureString,
  parseJsonArraySafe,
  safeArray,
  coerceNumber,
  normalizeIngredient,
  normalizeStep,
  calculateSimilarity,
  deduplicateSavedRecipes,
  isDuplicateTitle,
  convertToRecipeInsert,
  sanitizeForInsert,
  ensureStepsCoverIngredients,
} from '../recipe';

describe('Recipe Utilities', () => {
  describe('ensureString', () => {
    it('should return the string value as-is', () => {
      expect(ensureString('hello', 'fallback', 'test')).toBe('hello');
    });

    it('should return fallback for null', () => {
      expect(ensureString(null, 'fallback', 'test')).toBe('fallback');
    });

    it('should return fallback for undefined', () => {
      expect(ensureString(undefined, 'fallback', 'test')).toBe('fallback');
    });

    it('should convert number to string', () => {
      expect(ensureString(42, 'fallback', 'test')).toBe('42');
    });

    it('should convert boolean to string', () => {
      expect(ensureString(true, 'fallback', 'test')).toBe('true');
    });
  });

  describe('parseJsonArraySafe', () => {
    it('should return already-parsed array', () => {
      const input = [1, 2, 3];
      expect(parseJsonArraySafe(input, 'test')).toEqual(input);
    });

    it('should parse JSON string to array', () => {
      const input = '["a", "b", "c"]';
      expect(parseJsonArraySafe(input, 'test')).toEqual(['a', 'b', 'c']);
    });

    it('should return null for non-array JSON', () => {
      const input = '{"key": "value"}';
      expect(parseJsonArraySafe(input, 'test')).toBeNull();
    });

    it('should return null for invalid JSON', () => {
      const input = '{invalid json}';
      expect(parseJsonArraySafe(input, 'test')).toBeNull();
    });

    it('should return null for empty string', () => {
      expect(parseJsonArraySafe('', 'test')).toBeNull();
    });

    it('should return null for non-string/non-array', () => {
      expect(parseJsonArraySafe(42, 'test')).toBeNull();
    });
  });

  describe('safeArray', () => {
    it('should return array as-is', () => {
      const input = [1, 2, 3];
      expect(safeArray(input)).toEqual(input);
    });

    it('should return empty array for null', () => {
      expect(safeArray(null)).toEqual([]);
    });

    it('should return empty array for undefined', () => {
      expect(safeArray(undefined)).toEqual([]);
    });

    it('should return empty array for non-array', () => {
      expect(safeArray('string')).toEqual([]);
    });
  });

  describe('coerceNumber', () => {
    it('should return number as-is', () => {
      expect(coerceNumber(42, 0)).toBe(42);
    });

    it('should return fallback for NaN', () => {
      expect(coerceNumber(NaN, 0)).toBe(0);
    });

    it('should parse numeric string', () => {
      expect(coerceNumber('42', 0)).toBe(42);
    });

    it('should return fallback for non-numeric string', () => {
      expect(coerceNumber('abc', 0)).toBe(0);
    });

    it('should return fallback for null', () => {
      expect(coerceNumber(null, 0)).toBe(0);
    });
  });

  describe('normalizeIngredient', () => {
    it('should normalize ingredient with all fields', () => {
      const ing = { name: 'flour', amount: '2', unit: 'cups' };
      expect(normalizeIngredient(ing)).toEqual({
        name: 'flour',
        amount: '2',
        unit: 'cups',
      });
    });

    it('should handle missing unit', () => {
      const ing = { name: 'salt', amount: '1 tsp' };
      expect(normalizeIngredient(ing)).toEqual({
        name: 'salt',
        amount: '1 tsp',
        unit: undefined,
      });
    });

    it('should use default name for missing/empty name', () => {
      const ing = { amount: '2', unit: 'cups' };
      expect(normalizeIngredient(ing).name).toBe('ingredient');
    });

    it('should trim whitespace', () => {
      const ing = { name: '  flour  ', amount: '  2  ', unit: '  cups  ' };
      expect(normalizeIngredient(ing)).toEqual({
        name: 'flour',
        amount: '2',
        unit: 'cups',
      });
    });
  });

  describe('normalizeStep', () => {
    it('should normalize string step', () => {
      const step = 'Mix the ingredients';
      const result = normalizeStep(step, 0);
      expect(result).toEqual({
        step: 1,
        instruction: 'Mix the ingredients',
        duration: undefined,
      });
    });

    it('should normalize object step with instruction field', () => {
      const step = { instruction: 'Mix ingredients', duration: 5 };
      const result = normalizeStep(step, 0);
      expect(result).toEqual({
        step: 1,
        instruction: 'Mix ingredients',
        duration: 5,
      });
    });

    it('should normalize object step with text field', () => {
      const step = { text: 'Mix ingredients' };
      const result = normalizeStep(step, 1);
      expect(result).toEqual({
        step: 2,
        instruction: 'Mix ingredients',
        duration: undefined,
      });
    });

    it('should handle null/undefined step', () => {
      expect(normalizeStep(null, 0)).toEqual({
        step: 1,
        instruction: '',
        duration: undefined,
      });
    });
  });

  describe('calculateSimilarity', () => {
    it('should return 1 for identical strings', () => {
      expect(calculateSimilarity('hello world', 'hello world')).toBe(1);
    });

    it('should return 0 for completely different strings', () => {
      expect(calculateSimilarity('abc', 'xyz')).toBe(0);
    });

    it('should calculate partial similarity', () => {
      // "hello world" vs "hello there" - overlap: "hello" (1 word), union: 3 words
      // similarity = 1/3 ≈ 0.333
      const similarity = calculateSimilarity('hello world', 'hello there');
      expect(similarity).toBeGreaterThan(0);
      expect(similarity).toBeLessThan(1);
    });

    it('should be case-insensitive', () => {
      expect(calculateSimilarity('Hello', 'HELLO')).toBe(1);
    });
  });

  describe('deduplicateSavedRecipes', () => {
    it('should keep recipes without duplicates', () => {
      const recipes = [
        { db_id: '1', title: 'Recipe 1' },
        { db_id: '2', title: 'Recipe 2' },
      ];
      const result = deduplicateSavedRecipes(recipes);
      expect(result.cleaned).toHaveLength(2);
      expect(result.duplicatesRemoved).toBe(0);
    });

    it('should remove duplicates by db_id', () => {
      const recipes = [
        { db_id: '1', title: 'Recipe 1' },
        { db_id: '1', title: 'Recipe 1 Updated' },
      ];
      const result = deduplicateSavedRecipes(recipes);
      expect(result.cleaned).toHaveLength(1);
      expect(result.duplicatesRemoved).toBe(1);
      expect(result.cleaned[0].title).toBe('Recipe 1 Updated');
    });

    it('should remove duplicates by temp_id', () => {
      const recipes = [
        { temp_id: 'temp1', title: 'Recipe 1' },
        { temp_id: 'temp1', title: 'Recipe 1 Updated' },
      ];
      const result = deduplicateSavedRecipes(recipes);
      expect(result.cleaned).toHaveLength(1);
      expect(result.duplicatesRemoved).toBe(1);
    });

    it('should handle mixed db_id and temp_id', () => {
      const recipes = [
        { db_id: '1', title: 'Published Recipe' },
        { temp_id: 'temp1', title: 'Draft Recipe' },
        { db_id: '1', title: 'Published Recipe Updated' },
      ];
      const result = deduplicateSavedRecipes(recipes);
      expect(result.cleaned).toHaveLength(2);
      expect(result.duplicatesRemoved).toBe(1);
    });
  });

  describe('isDuplicateTitle', () => {
    it('should detect identical titles', () => {
      const result = isDuplicateTitle('Pasta Carbonara', ['Pasta Carbonara'], 0.8);
      expect(result).toBe(true);
    });

    it('should detect similar titles above threshold', () => {
      const result = isDuplicateTitle(
        'Pasta Carbonara Deluxe',
        ['Pasta Carbonara'],
        0.5
      );
      expect(result).toBe(true);
    });

    it('should not detect dissimilar titles', () => {
      const result = isDuplicateTitle('Pizza', ['Pasta'], 0.8);
      expect(result).toBe(false);
    });

    it('should be case-insensitive', () => {
      const result = isDuplicateTitle(
        'PASTA CARBONARA',
        ['pasta carbonara'],
        0.8
      );
      expect(result).toBe(true);
    });

    it('should use custom threshold', () => {
      const result1 = isDuplicateTitle(
        'Pasta',
        ['Pasta Carbonara'],
        0.9
      );
      const result2 = isDuplicateTitle(
        'Pasta',
        ['Pasta Carbonara'],
        0.3
      );
      expect(result1).toBe(false);
      expect(result2).toBe(true);
    });
  });

  describe('convertToRecipeInsert', () => {
    it('should convert GeneratedRecipe to RecipeInsert', () => {
      const recipe = {
        title: 'Test Recipe',
        description: 'A test recipe',
        ingredients: [{ name: 'flour', amount: '2', unit: 'cups' }],
        steps: ['Mix', 'Bake'],
        prepTime: 15,
        cookTime: 30,
        servings: 4,
        style: 'Italian',
        dietaryTags: ['vegetarian'],
        difficulty: 'easy' as const,
        imagePrompt: 'Food photo',
      };
      
      const result = convertToRecipeInsert(recipe, 'user-123');
      
      expect(result.user_id).toBe('user-123');
      expect(result.title).toBe('Test Recipe');
      expect(result.is_public).toBe(false);
      expect(result.ingredients).toHaveLength(1);
      expect(result.steps).toHaveLength(2);
    });

    it('should normalize difficulty', () => {
      const recipe = {
        title: 'Test',
        description: '',
        ingredients: [],
        steps: [],
        prepTime: 0,
        cookTime: 0,
        servings: 4,
        style: 'test',
        dietaryTags: [],
        difficulty: 'invalid' as any,
        imagePrompt: '',
      };
      
      const result = convertToRecipeInsert(recipe, 'user-123');
      expect(result.difficulty).toBeNull();
    });
  });

  describe('ensureStepsCoverIngredients', () => {
    it('adds a reminder step when ingredients are missing from steps', () => {
      const steps = ['Mix flour and sugar.'];
      const ingredients = [
        { name: 'flour', amount: '1 cup' },
        { name: 'sugar', amount: '2 tbsp' },
        { name: 'butter', amount: '50g' },
      ];

      const result = ensureStepsCoverIngredients(steps, ingredients);
      expect(result[result.length - 1]).toContain('Use remaining ingredients');
      expect(result[result.length - 1]).toContain('butter');
    });

    it('does not duplicate the reminder step if already present', () => {
      const steps = ['Use remaining ingredients: butter'];
      const ingredients = [{ name: 'butter', amount: '50g' }];

      const result = ensureStepsCoverIngredients(steps, ingredients);
      expect(result).toHaveLength(1);
    });

    it('returns original steps when all ingredients are mentioned', () => {
      const steps = ['Combine flour and sugar.', 'Melt butter and add.'];
      const ingredients = [
        { name: 'flour', amount: '1 cup' },
        { name: 'sugar', amount: '2 tbsp' },
        { name: 'butter', amount: '50g' },
      ];

      const result = ensureStepsCoverIngredients(steps, ingredients);
      expect(result).toEqual(steps);
    });
  });

  describe('sanitizeForInsert', () => {
    it('should sanitize recipe data', () => {
      const recipe = {
        title: '  Test Recipe  ',
        description: '  A test recipe  ',
        ingredients: [{ name: 'flour', amount: '2', unit: 'cups' }],
        steps: ['Mix', '', 'Bake'],
      };
      
      const result = sanitizeForInsert(recipe);
      
      expect(result.title).toBe('Test Recipe');
      expect(result.description).toBe('A test recipe');
      expect(result.steps).toHaveLength(2); // Empty step removed
    });

    it('should apply length limits', () => {
      const recipe = {
        title: 'a'.repeat(300),
        description: 'b'.repeat(600),
        ingredients: [],
        steps: [],
      };
      
      const result = sanitizeForInsert(recipe);
      
      expect(result.title.length).toBe(200);
      expect(result.description?.length).toBe(200);
    });

    it('should handle missing fields', () => {
      const recipe = {
        ingredients: [],
        steps: [],
      };
      
      const result = sanitizeForInsert(recipe);
      
      expect(result.title).toBe('Untitled Recipe');
      expect(result.description).toBeNull();
      expect(result.caption).toBeNull();
      expect(result.prompt).toBeNull();
    });
  });
});





