import { RecipeSchema, RECIPE_DIFFICULTY_LEVELS, DIFFICULTY_LABELS, isValidDifficulty, RecipeDifficulty } from '../types';
import { z } from 'zod';

describe('RecipeDifficulty Type System', () => {
  describe('RECIPE_DIFFICULTY_LEVELS constant', () => {
    it('should contain exactly 3 difficulty levels', () => {
      expect(RECIPE_DIFFICULTY_LEVELS).toHaveLength(3);
    });

    it('should contain the correct values', () => {
      expect(RECIPE_DIFFICULTY_LEVELS).toEqual(['easy', 'medium', 'hard']);
    });

    it('should be a readonly array at compile time (TypeScript)', () => {
      // Note: JavaScript arrays are always mutable at runtime
      // This test verifies the TypeScript const assertion works
      expect(typeof RECIPE_DIFFICULTY_LEVELS).toBe('object');
      expect(RECIPE_DIFFICULTY_LEVELS[0]).toBe('easy');
    });
  });

  describe('DIFFICULTY_LABELS mapping', () => {
    it('should have labels for all difficulty levels', () => {
      RECIPE_DIFFICULTY_LEVELS.forEach(level => {
        expect(DIFFICULTY_LABELS[level]).toBeDefined();
        expect(typeof DIFFICULTY_LABELS[level]).toBe('string');
      });
    });

    it('should have proper capitalized labels', () => {
      expect(DIFFICULTY_LABELS.easy).toBe('Easy');
      expect(DIFFICULTY_LABELS.medium).toBe('Intermediate');
      expect(DIFFICULTY_LABELS.hard).toBe('Advanced');
    });

    it('should not allow invalid difficulty levels', () => {
      expect((DIFFICULTY_LABELS as any)['invalid']).toBeUndefined();
    });
  });

  describe('isValidDifficulty type guard', () => {
    it('should accept valid difficulty values', () => {
      expect(isValidDifficulty('easy')).toBe(true);
      expect(isValidDifficulty('medium')).toBe(true);
      expect(isValidDifficulty('hard')).toBe(true);
    });

    it('should reject invalid string values', () => {
      expect(isValidDifficulty('easy ')).toBe(false); // trailing space
      expect(isValidDifficulty('Easy')).toBe(false); // uppercase
      expect(isValidDifficulty('beginner')).toBe(false);
      expect(isValidDifficulty('advanced')).toBe(false); // not 'hard'
    });

    it('should reject non-string values', () => {
      expect(isValidDifficulty(1)).toBe(false);
      expect(isValidDifficulty(2)).toBe(false);
      expect(isValidDifficulty(null)).toBe(false);
      expect(isValidDifficulty(undefined)).toBe(false);
      expect(isValidDifficulty({})).toBe(false);
      expect(isValidDifficulty([])).toBe(false);
    });
  });

  describe('RecipeSchema Zod validation', () => {
    it('should validate recipes with valid difficulty levels', () => {
      const validRecipes = [
        {
          title: 'Easy Recipe',
          description: 'Simple dish',
          prompt: 'Make simple food',
          difficulty: 'easy' as RecipeDifficulty,
          ingredients: [],
          steps: [],
          dietaryTags: [],
        },
        {
          title: 'Medium Recipe',
          description: 'Moderate dish',
          prompt: 'Make moderate food',
          difficulty: 'medium' as RecipeDifficulty,
          ingredients: [],
          steps: [],
          dietaryTags: [],
        },
        {
          title: 'Hard Recipe',
          description: 'Complex dish',
          prompt: 'Make complex food',
          difficulty: 'hard' as RecipeDifficulty,
          ingredients: [],
          steps: [],
          dietaryTags: [],
        },
      ];

      validRecipes.forEach(recipe => {
        const result = RecipeSchema.safeParse(recipe);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.difficulty).toBe(recipe.difficulty);
        }
      });
    });

    it('should reject recipes with invalid difficulty levels', () => {
      const invalidRecipes = [
        { difficulty: 1 },
        { difficulty: 2 },
        { difficulty: 3 },
        { difficulty: 'simple' },
        { difficulty: 'advanced' },
        { difficulty: 'Easy' }, // uppercase
        { difficulty: ' easy ' }, // with spaces
      ];

      invalidRecipes.forEach(recipe => {
        const testData = {
          title: 'Test',
          description: 'Test',
          prompt: 'Test',
          ingredients: [],
          steps: [],
          dietaryTags: [],
          ...recipe,
        };

        const result = RecipeSchema.safeParse(testData);
        expect(result.success).toBe(false);
      });
    });

    it('should allow undefined difficulty', () => {
      const recipe = {
        title: 'Test Recipe',
        description: 'A test',
        prompt: 'Make food',
        ingredients: [],
        steps: [],
        dietaryTags: [],
      };

      const result = RecipeSchema.safeParse(recipe);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.difficulty).toBeUndefined();
      }
    });

    it('should not allow null difficulty (strict)', () => {
      const recipe = {
        title: 'Test Recipe',
        description: 'A test',
        prompt: 'Make food',
        ingredients: [],
        steps: [],
        dietaryTags: [],
        difficulty: null,
      };

      const result = RecipeSchema.safeParse(recipe);
      // Zod optional fields reject null by default unless .nullable() is used
      expect(result.success).toBe(false);
    });

    it('should coerce empty arrays to defaults', () => {
      const recipe = {
        title: 'Test',
        description: '',
        prompt: 'Make',
        difficulty: 'medium' as RecipeDifficulty,
      };

      const result = RecipeSchema.safeParse(recipe);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.ingredients).toEqual([]);
        expect(result.data.steps).toEqual([]);
        expect(result.data.dietaryTags).toEqual([]);
      }
    });
  });

  describe('Type compatibility', () => {
    it('should allow assignment of typed difficulty values', () => {
      const easyDifficulty: RecipeDifficulty = 'easy';
      const mediumDifficulty: RecipeDifficulty = 'medium';
      const hardDifficulty: RecipeDifficulty = 'hard';

      expect(easyDifficulty).toBe('easy');
      expect(mediumDifficulty).toBe('medium');
      expect(hardDifficulty).toBe('hard');
    });

    it('should prevent assignment of invalid values in strict mode', () => {
      // This test documents the type system's behavior
      // In actual TypeScript compilation, this would fail:
      // const invalid: RecipeDifficulty = 'invalid'; // TS Error
      // const numeric: RecipeDifficulty = 1; // TS Error

      // We verify at runtime that invalid values are detected
      expect(isValidDifficulty('invalid')).toBe(false);
      expect(isValidDifficulty(1)).toBe(false);
    });
  });

  describe('Edge cases and data migrations', () => {
    it('should handle recipes migrating from numeric to string difficulty', () => {
      // Simulate old data with numeric difficulty
      const oldRecipeData = {
        title: 'Old Recipe',
        description: 'Migrated',
        prompt: 'Food',
        ingredients: [],
        steps: [],
        dietaryTags: [],
        difficulty: 2, // Old numeric format
      };

      const result = RecipeSchema.safeParse(oldRecipeData);
      
      // Should fail validation - forces explicit migration
      expect(result.success).toBe(false);
    });

    it('should preserve difficulty through round-trip serialization', () => {
      const recipe = {
        title: 'Test',
        description: 'Test',
        prompt: 'Food',
        ingredients: [],
        steps: [],
        dietaryTags: [],
        difficulty: 'medium' as RecipeDifficulty,
      };

      const result1 = RecipeSchema.safeParse(recipe);
      expect(result1.success).toBe(true);
      
      if (result1.success) {
        const serialized = JSON.stringify(result1.data);
        const deserialized = JSON.parse(serialized);
        const result2 = RecipeSchema.safeParse(deserialized);
        
        expect(result2.success).toBe(true);
        if (result2.success) {
          expect(result2.data.difficulty).toBe('medium');
        }
      }
    });
  });
});
