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
import { useRecipeStore } from '../recipe';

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
    // Cooking mode state
    sessionId: null,
    recipeId: null,
    recipeName: null,
    servings: 1,
    startedAt: null,
    lastPersistedAt: null,
    stepIndex: 0,
    steps: [],
    ingredientChecklist: {},
    utensilChecklist: {},
    timers: {},
    sessionStatus: 'idle',
    completionHistory: [],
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

describe('useRecipeStore.cookingMode.resumeSessionFromStorage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetStoreState();
  });

  it('recalculates timer remainingMs and updates lastTickedAt when resuming active session', () => {
    const mockNow = 1000000; // Fixed timestamp for testing
    const timerDurationMs = 300000; // 5 minutes
    const elapsedMs = 60000; // 1 minute elapsed
    const targetAt = mockNow + timerDurationMs; // Timer should end at this time

    // Mock Date.now to return fixed time
    jest.spyOn(Date, 'now').mockReturnValue(mockNow);

    // Set up active cooking session with a running timer
    useRecipeStore.setState({
      sessionId: 'test-session',
      recipeId: 'recipe-123',
      recipeName: 'Test Recipe',
      sessionStatus: 'active',
      timers: {
        'timer-1': {
          id: 'timer-1',
          label: 'Test Timer',
          targetAt,
          remainingMs: timerDurationMs,
          lastTickedAt: mockNow - elapsedMs, // Timer was last ticked 1 minute ago
          status: 'running',
        },
      },
    });

    // Call resume session
    useRecipeStore.getState().resumeSessionFromStorage();

    const state = useRecipeStore.getState();
    const timer = state.timers['timer-1'];

    // Timer should still be running with recalculated remaining time
    expect(timer.status).toBe('running');
    expect(timer.remainingMs).toBe(timerDurationMs); // Should be recalculated to full duration since no real time passed
    expect(timer.lastTickedAt).toBe(mockNow);
    expect(state.lastPersistedAt).toBe(mockNow);
  });

  it('marks overdue timers as completed when resuming active session', () => {
    const mockNow = 1000000; // Fixed timestamp for testing
    const timerDurationMs = 300000; // 5 minutes
    const elapsedMs = 400000; // 6.67 minutes elapsed (past timer end)
    const targetAt = mockNow - elapsedMs + timerDurationMs; // Timer should have ended already

    // Mock Date.now to return time after timer should have ended
    jest.spyOn(Date, 'now').mockReturnValue(mockNow);

    // Set up active cooking session with an overdue running timer
    useRecipeStore.setState({
      sessionId: 'test-session',
      recipeId: 'recipe-123',
      recipeName: 'Test Recipe',
      sessionStatus: 'active',
      timers: {
        'timer-1': {
          id: 'timer-1',
          label: 'Test Timer',
          targetAt,
          remainingMs: 1000, // Timer should have 1 second left but has expired
          lastTickedAt: mockNow - elapsedMs,
          status: 'running',
        },
      },
    });

    // Call resume session
    useRecipeStore.getState().resumeSessionFromStorage();

    const state = useRecipeStore.getState();
    const timer = state.timers['timer-1'];

    // Timer should be marked as completed
    expect(timer.status).toBe('completed');
    expect(timer.remainingMs).toBe(0);
    expect(timer.lastTickedAt).toBe(mockNow);
    expect(state.lastPersistedAt).toBe(mockNow);
  });

  it('does nothing when session is not active', () => {
    const mockNow = 1000000;

    // Mock Date.now
    jest.spyOn(Date, 'now').mockReturnValue(mockNow);

    // Set up completed cooking session with a running timer
    useRecipeStore.setState({
      sessionId: 'test-session',
      recipeId: 'recipe-123',
      recipeName: 'Test Recipe',
      sessionStatus: 'completed', // Not active
      timers: {
        'timer-1': {
          id: 'timer-1',
          label: 'Test Timer',
          targetAt: mockNow + 300000,
          remainingMs: 300000,
          lastTickedAt: mockNow - 60000,
          status: 'running',
        },
      },
    });

    // Call resume session
    useRecipeStore.getState().resumeSessionFromStorage();

    const state = useRecipeStore.getState();
    const timer = state.timers['timer-1'];

    // Timer should remain unchanged
    expect(timer.status).toBe('running');
    expect(timer.remainingMs).toBe(300000);
    expect(timer.lastTickedAt).toBe(mockNow - 60000); // Not updated
    expect(state.lastPersistedAt).toBeNull(); // Not set
  });
});
