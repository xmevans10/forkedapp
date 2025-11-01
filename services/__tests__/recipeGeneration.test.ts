// Mock gemini.ts BEFORE importing recipeGeneration (which imports gemini)
jest.mock('../gemini', () => {
  const mockResponse = {
    text: jest.fn(() => Promise.resolve(JSON.stringify({
      title: 'Test Dish',
      description: 'Tasty',
      ingredients: [{ name: 'Flour', amount: '1 cup' }],
      steps: ['Mix', 'Bake'],
      prepTime: 10,
      cookTime: 20,
      servings: 2,
      style: 'comfort',
      dietaryTags: ['vegetarian'],
      difficulty: 'easy',
      imagePrompt: 'A tasty dish',
    }))),
  };

  return {
    geminiTextModel: {
      generateContent: jest.fn(() => Promise.resolve({ response: mockResponse })),
    },
    textModelFallback1: {
      generateContent: jest.fn(() => Promise.resolve({ response: mockResponse })),
    },
    textModelFallback2: {
      generateContent: jest.fn(() => Promise.resolve({ response: mockResponse })),
    },
  };
});

// Mock flux.ts which recipeGeneration also imports
jest.mock('../flux', () => ({
  generateRecipeImage: jest.fn().mockResolvedValue({
    success: true,
    imageUrl: 'https://supabase.example.com/image.jpg',
  }),
}));

import * as billing from '../billing';
import * as telemetry from '@utils/telemetry';
import * as recipeGeneration from '../recipeGeneration';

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
  logImageGeneration: jest.fn(),
  logImageGenerationSkipped: jest.fn(),
}));

jest.mock('@constants/config', () => ({
  GEMINI_MODELS: {
    TEXT_PRIMARY: 'gemini-primary',
    TEXT_FALLBACK_1: 'gemini-fallback-1',
    TEXT_FALLBACK_2: 'gemini-fallback-2',
  },
  GEMINI_QUOTA: {
    MAX_QUOTA_FAILURES: 3,
    COOLDOWN_MS: 3600000,
    IMAGE_GENERATION_ENABLED: true,
  },
}));

// Mock quotaState which recipeGeneration imports
jest.mock('../quotaState', () => ({
  isImageGenerationAllowed: jest.fn().mockResolvedValue({ allowed: true }),
  recordImageFailure: jest.fn(),
  recordImageSuccess: jest.fn(),
  recordTextFailure: jest.fn(),
  recordTextSuccess: jest.fn(),
  syncQuotaFromEntitlements: jest.fn(),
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

    jest.spyOn(recipeGeneration, 'generateRecipe').mockResolvedValue(sampleRecipe as any);

    const result = await recipeGeneration.generateRecipeWithQuotaCheck('user-1', options);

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

describe('generateRecipeImageWithQuotaCheck', () => {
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

  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  it('logs image generation billing exactly once on success', async () => {
    const mockImageUrl = 'https://supabase.example.com/image.jpg';
    
    (billing.calculateImageCost as jest.Mock).mockReturnValue(0.04);
    (billing.logUsage as jest.Mock).mockResolvedValue({ error: null });

    // Mock flux.generateRecipeImage to return success
    const fluxModule = require('../flux');
    (fluxModule.generateRecipeImage as jest.Mock).mockResolvedValueOnce({
      success: true,
      imageUrl: mockImageUrl,
    });

    const result = await recipeGeneration.generateRecipeImageWithQuotaCheck(
      'user-1',
      sampleRecipe as any
    );

    expect(result.success).toBe(true);
    expect(result.imageUrl).toBe(mockImageUrl);
    
    expect(billing.logUsage).toHaveBeenCalledTimes(1);
    expect(billing.logUsage).toHaveBeenCalledWith(
      'user-1',
      'image_generated',
      expect.objectContaining({
        modelName: 'flux-pro-1.1',
        costUsd: 0.04,
      })
    );

    expect(telemetry.logImageCost).toHaveBeenCalledWith(
      'user-1',
      'flux-pro-1.1',
      {},
      0.04
    );
  });

  it('does not log billing if image generation fails', async () => {
    (billing.logUsage as jest.Mock).mockResolvedValue({ error: null });

    // Mock flux.generateRecipeImage to return failure
    const fluxModule = require('../flux');
    (fluxModule.generateRecipeImage as jest.Mock).mockResolvedValueOnce({
      success: false,
      error: 'Generation failed',
    });

    const result = await recipeGeneration.generateRecipeImageWithQuotaCheck(
      'user-1',
      sampleRecipe as any
    );

    expect(result.success).toBe(false);
    
    expect(billing.logUsage).not.toHaveBeenCalled();
  });
});
