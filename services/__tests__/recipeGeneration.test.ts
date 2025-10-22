import { QuotaExceededError } from '../../types/billing';
import * as billing from '../billing';
import * as telemetry from '@utils/telemetry';

jest.mock('../billing', () => ({
  checkQuota: jest.fn(),
  calculateRecipeCost: jest.fn(),
  logUsage: jest.fn(),
  logQuotaFailure: jest.fn(),
  logUsageEvent: jest.fn(),
}));

jest.mock('@utils/telemetry', () => ({
  logGeminiRequest: jest.fn(),
  logQuotaFailure: jest.fn(),
  logRecipeGeneration: jest.fn(),
  logRecipeCost: jest.fn(),
  logQuotaLimitHit: jest.fn(),
  logImageCost: jest.fn(),
}));

jest.mock('@constants/config', () => ({
  GEMINI_MODELS: {
    TEXT_PRIMARY: 'gemini-primary',
    TEXT_FALLBACK_1: 'gemini-fallback-1',
    TEXT_FALLBACK_2: 'gemini-fallback-2',
  },
}));

describe('generateRecipeWithQuotaCheck', () => {
  const sampleRecipe = {
    title: 'Test Dish',
    description: 'Tasty',
    ingredients: [{ name: 'Flour', amount: '1 cup' }],
    steps: ['Mix', 'Bake'],
    prepTime: 10,
    cookTime: 20,
    servings: 2,
    style: 'comfort',
    dietaryTags: ['vegetarian'],
    difficulty: 'easy' as const,
    imagePrompt: 'A tasty dish',
  };

  const options = {
    prompt: 'Make something tasty',
    style: 'comfort',
    dietaryTags: ['vegetarian'],
    servings: 2,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  it('throws QuotaExceededError when quota disallows generation', async () => {
    const quotaCheck = {
      allowed: false,
      reason: 'recipe_quota_exceeded',
      recipes_used: 10,
      recipes_quota: 10,
      images_used: 0,
      images_quota: 3,
    };

    (billing.checkQuota as jest.Mock).mockResolvedValue({
      quotaCheck,
      error: null,
    });

    const { generateRecipeWithQuotaCheck } = await import('../recipeGeneration');

    await expect(generateRecipeWithQuotaCheck('user-1', options)).rejects.toBeInstanceOf(
      QuotaExceededError
    );

    expect(telemetry.logQuotaLimitHit).toHaveBeenCalledWith(
      'user-1',
      'recipe',
      'unknown',
      quotaCheck.recipes_used,
      quotaCheck.recipes_quota
    );
  });

  it('logs usage when generation succeeds', async () => {
    (billing.checkQuota as jest.Mock).mockResolvedValue({
      quotaCheck: {
        allowed: true,
        reason: null,
        recipes_used: 2,
        recipes_quota: 10,
        images_used: 0,
        images_quota: 3,
      },
      error: null,
    });

    (billing.calculateRecipeCost as jest.Mock).mockReturnValue(0.01);
    (billing.logUsage as jest.Mock).mockResolvedValue({ error: null });

    const recipeModule = await import('../recipeGeneration');
    jest.spyOn(recipeModule, 'generateRecipe').mockResolvedValue(sampleRecipe as any);

    const result = await recipeModule.generateRecipeWithQuotaCheck('user-1', options);

    expect(result).toEqual(sampleRecipe);
    expect(billing.logUsage).toHaveBeenCalledWith(
      'user-1',
      'recipe_generated',
      expect.objectContaining({
        modelName: 'gemini-primary',
        costUsd: 0.01,
        style: options.style,
        dietaryTags: options.dietaryTags,
      })
    );
    expect(telemetry.logRecipeCost).toHaveBeenCalledWith(
      'user-1',
      'gemini-primary',
      expect.any(Object),
      0.01
    );
  });

  it('throws friendly error when quota check fails unexpectedly', async () => {
    (billing.checkQuota as jest.Mock).mockResolvedValue({
      quotaCheck: null,
      error: null,
    });

    const { generateRecipeWithQuotaCheck } = await import('../recipeGeneration');

    await expect(generateRecipeWithQuotaCheck('user-1', options)).rejects.toThrow(
      'Unable to verify usage quota. Please try again.'
    );
  });
});
