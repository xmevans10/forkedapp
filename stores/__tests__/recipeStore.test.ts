import { act } from 'react-test-renderer';
import { QuotaExceededError } from '../../types/billing';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
  removeItem: jest.fn().mockResolvedValue(undefined),
}));

const mockUser = { id: 'user-123' };

jest.mock('@stores/authStore', () => ({
  useAuthStore: {
    getState: () => ({ user: mockUser }),
  },
}));

const generateRecipeWithQuotaCheckMock = jest.fn();
const generateRecipeImageWithQuotaCheckMock = jest.fn();

jest.mock('@services/recipeGeneration', () => ({
  generateRecipeWithQuotaCheck: generateRecipeWithQuotaCheckMock,
  generateRecipeImageWithQuotaCheck: generateRecipeImageWithQuotaCheckMock,
  RECIPE_STYLES: [],
  DIETARY_TAGS: [],
}));

jest.mock('@services/recipes', () => ({
  insertDraftRecipe: jest.fn(),
}));

// Import after mocks so the store uses mocked dependencies
import { useRecipeStore } from '../recipeStore';

const baseRecipe = {
  title: 'Gemini Recipe',
  description: 'Generated',
  ingredients: [{ name: 'Flour', amount: '1 cup' }],
  steps: ['Mix', 'Bake'],
  prepTime: 5,
  cookTime: 10,
  servings: 2,
  style: 'comfort',
  dietaryTags: [],
  difficulty: 'easy' as const,
  imagePrompt: 'A nice photo',
};

const resetStoreState = () => {
  useRecipeStore.setState({
    currentRecipe: null,
    generatedRecipes: [],
    savedRecipes: [],
    likedRecipeIds: [],
    syncQueue: [],
    quarantinedRecipes: [],
    isGenerating: false,
    generationProgress: 0,
    generationStep: '',
    imageSkipped: false,
    imageSkipReason: null,
    imageRetryTime: null,
    error: null,
  });
};

describe('useRecipeStore.generateRecipe', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetStoreState();
  });

  it('stores generated recipe and image metadata', async () => {
    generateRecipeWithQuotaCheckMock.mockResolvedValue(baseRecipe);
    generateRecipeImageWithQuotaCheckMock.mockResolvedValue({
      success: true,
      imageUrl: 'https://example.com/image.png',
    });

    await act(async () => {
      await useRecipeStore.getState().generateRecipe({
        prompt: 'Make pasta',
        style: 'comfort',
        dietaryTags: [],
      });
    });

    const state = useRecipeStore.getState();
    expect(state.currentRecipe?.imageUrl).toBe('https://example.com/image.png');
    expect(state.currentRecipe?.prompt).toBe('Make pasta');
    expect(state.generationProgress).toBe(100);
    expect(state.isGenerating).toBe(false);
    expect(state.generatedRecipes).toHaveLength(1);
    expect(generateRecipeImageWithQuotaCheckMock).toHaveBeenCalledWith(mockUser.id, expect.any(Object));
  });

  it('captures quota errors gracefully', async () => {
    generateRecipeWithQuotaCheckMock.mockRejectedValue(
      new QuotaExceededError('recipe_quota_exceeded', {
        allowed: false,
        reason: 'recipe_quota_exceeded',
        recipes_used: 5,
        recipes_quota: 5,
        images_used: 0,
        images_quota: 0,
      })
    );

    await act(async () => {
      await useRecipeStore.getState().generateRecipe({
        prompt: 'Make salad',
        style: 'healthy',
        dietaryTags: [],
      });
    });

    const state = useRecipeStore.getState();
    expect(state.error).toMatch(/monthly limit/i);
    expect(state.isGenerating).toBe(false);
    expect(state.generationProgress).toBe(0);
    expect(generateRecipeImageWithQuotaCheckMock).not.toHaveBeenCalled();
  });
});
