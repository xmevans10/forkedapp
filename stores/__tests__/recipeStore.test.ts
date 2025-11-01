// Mocks must be at the very top before any imports
const mockGenerateRecipeWithQuotaCheck = jest.fn();
const mockGenerateRecipeImageWithQuotaCheck = jest.fn();

jest.mock('@services/recipeGeneration', () => ({
  __esModule: true,
  generateRecipeWithQuotaCheck: (...args: any[]) => mockGenerateRecipeWithQuotaCheck(...args),
  generateRecipeImageWithQuotaCheck: (...args: any[]) => mockGenerateRecipeImageWithQuotaCheck(...args),
  RECIPE_STYLES: [],
  DIETARY_TAGS: [],
}));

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

import { act } from 'react-test-renderer';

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
    mockGenerateRecipeWithQuotaCheck.mockResolvedValue(baseRecipe);
    mockGenerateRecipeImageWithQuotaCheck.mockResolvedValue({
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
    expect(mockGenerateRecipeImageWithQuotaCheck).toHaveBeenCalledWith(mockUser.id, expect.any(Object));
  });

});
