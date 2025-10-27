import * as billing from '../billing';
import * as telemetry from '@utils/telemetry';

jest.mock('../billing', () => ({
  calculateRecipeCost: jest.fn(),
  logUsage: jest.fn(),
  calculateImageCost: jest.fn(),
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


  it('logs usage when generation succeeds', async () => {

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

});
