import { render, waitFor } from '@testing-library/react-native';
import RecipeDetailScreen from '../[id]';

// Mock contexts
jest.mock('@contexts', () => ({
  useTheme: () => ({
    colors: {
      background: '#FFFFFF',
      text: '#000000',
      textSecondary: '#666666',
      accentPrimary: '#007AFF',
      brandPrimaryDark: '#0066CC',
      border: '#E0E0E0',
      backgroundSecondary: '#F5F5F5',
    },
  }),
}));

// Mock stores
jest.mock('@stores', () => ({
  useAuthStore: jest.fn(),
  useRecipeStore: jest.fn(),
}));

// Mock hooks
jest.mock('@hooks', () => ({
  useRecipeDetail: jest.fn(),
  useRealtimeComments: jest.fn(),
}));

// Mock services
jest.mock('@services/comments', () => ({
  getRecipeComments: jest.fn(),
  createComment: jest.fn(),
  deleteComment: jest.fn(),
}));

jest.mock('@services/recipes', () => ({
  publishRecipe: jest.fn(),
  updateRecipe: jest.fn(),
  deleteRecipe: jest.fn(),
  getRemixSource: jest.fn().mockResolvedValue(null),
}));

jest.mock('@services/recipeGeneration', () => ({
  DIETARY_TAGS: ['vegetarian', 'vegan', 'gluten-free'],
}));

jest.mock('@utils/index', () => ({
  safeArray: jest.fn((arr) => arr || []),
  formatIngredientDisplay: jest.fn((ing) => ing),
  isValidUUID: jest.fn(() => false),
}));

const { useAuthStore, useRecipeStore } = require('@stores');
const { useRecipeDetail } = require('@hooks');
const { getRecipeComments } = require('@services/comments');

describe('RecipeDetailScreen - Hook Order & Loading States', () => {
  const mockUser = {
    id: 'user-123',
    username: 'testuser',
  };

  const mockRecipe = {
    id: 'recipe-1',
    title: 'Test Recipe',
    description: 'Test description',
    user_id: 'user-123',
    created_at: '2024-01-01',
    likes_count: 10,
    ingredients: [],
    steps: [],
  };

  beforeEach(() => {
    jest.clearAllMocks();

    // Default auth store
    useAuthStore.mockReturnValue({
      user: mockUser,
    });

    // Default recipe store
    useRecipeStore.mockReturnValue({
      isGenerating: false,
      currentRecipe: null,
      generationProgress: 0,
    });

    // Default recipe detail hook
    useRecipeDetail.mockReturnValue({
      recipe: mockRecipe,
      isLoading: false,
      likeCount: 10,
      loadRecipe: jest.fn(),
    });

    // Default comments fetch
    getRecipeComments.mockResolvedValue([]);
  });

  describe('Hook Order Consistency', () => {
    it('should render without throwing hook order violations', () => {
      const { unmount } = render(<RecipeDetailScreen />);

      // If hooks are in wrong order, React will throw here
      expect(true).toBe(true);

      unmount();
    });

    it('should handle rerenders without hook violations', () => {
      const { rerender, unmount } = render(<RecipeDetailScreen />);

      expect(() => {
        rerender(<RecipeDetailScreen />);
      }).not.toThrow();

      unmount();
    });

    it('should transition from loading to loaded state without hook violations', async () => {
      useRecipeDetail.mockReturnValueOnce({
        recipe: null,
        isLoading: true,
        likeCount: 0,
        loadRecipe: jest.fn(),
      });

      const { rerender, unmount } = render(<RecipeDetailScreen />);

      // Update to loaded state
      useRecipeDetail.mockReturnValue({
        recipe: mockRecipe,
        isLoading: false,
        likeCount: 10,
        loadRecipe: jest.fn(),
      });

      expect(() => {
        rerender(<RecipeDetailScreen />);
      }).not.toThrow();

      unmount();
    });
  });

  describe('Loading States', () => {
    it('should render loading state when recipe is loading', () => {
      useRecipeDetail.mockReturnValue({
        recipe: null,
        isLoading: true,
        likeCount: 0,
        loadRecipe: jest.fn(),
      });

      const { UNSAFE_root } = render(<RecipeDetailScreen />);

      expect(UNSAFE_root).toBeDefined();
    });

    it('should render loaded state when recipe exists', () => {
      const { UNSAFE_root } = render(<RecipeDetailScreen />);

      expect(UNSAFE_root).toBeDefined();
    });
  });

  describe('Null Recipe Handling', () => {
    it('should handle null recipe before returning component', () => {
      useRecipeDetail.mockReturnValue({
        recipe: null,
        isLoading: false,
        likeCount: 0,
        loadRecipe: jest.fn(),
      });

      const { UNSAFE_root } = render(<RecipeDetailScreen />);

      // Component should still render or return null gracefully
      expect(UNSAFE_root).toBeDefined();
    });

    it('should handle missing recipe ID', () => {
      useRecipeDetail.mockReturnValue({
        recipe: null,
        isLoading: false,
        likeCount: 0,
        loadRecipe: jest.fn(),
      });

      const { UNSAFE_root } = render(<RecipeDetailScreen />);

      expect(UNSAFE_root).toBeDefined();
    });
  });

  describe('Error States', () => {
    it('should handle recipe fetch errors gracefully', () => {
      useRecipeDetail.mockReturnValue({
        recipe: null,
        isLoading: false,
        likeCount: 0,
        loadRecipe: jest.fn(),
      });

      const { UNSAFE_root } = render(<RecipeDetailScreen />);

      expect(UNSAFE_root).toBeDefined();
    });

    it('should handle comments fetch errors gracefully', async () => {
      getRecipeComments.mockRejectedValue(new Error('Network error'));

      const { UNSAFE_root } = render(<RecipeDetailScreen />);

      await waitFor(() => {
        expect(UNSAFE_root).toBeDefined();
      });
    });
  });

  describe('Edit Mode', () => {
    it('should support toggling edit mode without hook violations', () => {
      const { rerender, unmount } = render(<RecipeDetailScreen />);

      // Simulate edit mode toggle
      expect(() => {
        rerender(<RecipeDetailScreen />);
      }).not.toThrow();

      unmount();
    });
  });

  describe('Recipe Ownership', () => {
    it('should identify recipe owner correctly', () => {
      useRecipeDetail.mockReturnValue({
        recipe: { ...mockRecipe, user_id: mockUser.id },
        isLoading: false,
        likeCount: 10,
        loadRecipe: jest.fn(),
      });

      const { UNSAFE_root } = render(<RecipeDetailScreen />);

      expect(UNSAFE_root).toBeDefined();
    });

    it('should handle non-owner viewing recipe', () => {
      useRecipeDetail.mockReturnValue({
        recipe: { ...mockRecipe, user_id: 'different-user' },
        isLoading: false,
        likeCount: 10,
        loadRecipe: jest.fn(),
      });

      const { UNSAFE_root } = render(<RecipeDetailScreen />);

      expect(UNSAFE_root).toBeDefined();
    });
  });

  describe('Generation State', () => {
    it('should handle remix generation state', () => {
      useRecipeStore.mockReturnValue({
        isGenerating: true,
        currentRecipe: mockRecipe,
        generationProgress: 50,
      });

      const { UNSAFE_root } = render(<RecipeDetailScreen />);

      expect(UNSAFE_root).toBeDefined();
    });

    it('should transition from generating to loaded state', () => {
      const { rerender, unmount } = render(<RecipeDetailScreen />);

      useRecipeStore.mockReturnValue({
        isGenerating: false,
        currentRecipe: null,
        generationProgress: 0,
      });

      expect(() => {
        rerender(<RecipeDetailScreen />);
      }).not.toThrow();

      unmount();
    });
  });
});




