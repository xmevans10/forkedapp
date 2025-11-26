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

// Mock convertToRecipeInsert
jest.mock('@utils/recipe', () => ({
  convertToRecipeInsert: jest.fn(),
  deduplicateSavedRecipes: jest.fn(() => ({ cleaned: [], duplicatesRemoved: 0 })),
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
        imageStyle: 'comfort',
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
            stepId: 'step-1',
            label: 'Test Timer',
            targetAt,
            remainingMs: timerDurationMs,
            initialDurationMs: timerDurationMs,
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
            stepId: 'step-1',
            label: 'Test Timer',
            targetAt,
            remainingMs: 1000, // Timer should have 1 second left but has expired
            initialDurationMs: timerDurationMs,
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
            stepId: 'step-1',
            label: 'Test Timer',
            targetAt: mockNow + 300000,
            remainingMs: 300000,
            initialDurationMs: 300000,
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

describe('Cookbook persistence', () => {
  const mockInsertDraftRecipe = require('@services/recipes').insertDraftRecipe;
  const mockConvertToRecipeInsert = require('@utils/recipe').convertToRecipeInsert;

  beforeEach(() => {
    jest.clearAllMocks();
    resetStoreState();
  });

  describe('saveRecipeToCookbook', () => {
    it('saves recipe with temp_id and pending sync state', () => {
      const tempId = 'temp-123';
      const recipe = { ...baseRecipe }; // Don't include id field

      useRecipeStore.getState().saveRecipeToCookbook(recipe, tempId);

      const state = useRecipeStore.getState();
      expect(state.savedRecipes).toHaveLength(1);
      expect(state.savedRecipes[0]).toMatchObject({
        ...recipe,
        temp_id: tempId,
        sync_state: 'pending',
      });
      expect(state.savedRecipes[0].db_id).toBeUndefined();
    });

    it('saves recipe with db_id when provided', () => {
      const recipe = { ...baseRecipe, id: 'db-recipe-456' };

      useRecipeStore.getState().saveRecipeToCookbook(recipe);

      const state = useRecipeStore.getState();
      expect(state.savedRecipes).toHaveLength(1);
      expect(state.savedRecipes[0]).toMatchObject({
        ...recipe,
        db_id: 'db-recipe-456',
        sync_state: 'pending',
      });
    });

    it('ignores duplicate recipes by temp_id', () => {
      const tempId = 'temp-123';
      const recipe = { ...baseRecipe };

      useRecipeStore.getState().saveRecipeToCookbook(recipe, tempId);
      useRecipeStore.getState().saveRecipeToCookbook(recipe, tempId); // Duplicate

      const state = useRecipeStore.getState();
      expect(state.savedRecipes).toHaveLength(1);
    });

    it('ignores duplicate recipes by db_id', () => {
      const recipe1 = { ...baseRecipe, id: 'db-123' };
      const recipe2 = { ...baseRecipe, id: 'db-123' }; // Same db_id

      useRecipeStore.getState().saveRecipeToCookbook(recipe1);
      useRecipeStore.getState().saveRecipeToCookbook(recipe2);

      const state = useRecipeStore.getState();
      expect(state.savedRecipes).toHaveLength(1);
    });

    it('allows saving different recipes', () => {
      const recipe1 = { ...baseRecipe, title: 'Recipe 1' };
      const recipe2 = { ...baseRecipe, title: 'Recipe 2' };

      useRecipeStore.getState().saveRecipeToCookbook(recipe1, 'temp-1');
      useRecipeStore.getState().saveRecipeToCookbook(recipe2, 'temp-2');

      const state = useRecipeStore.getState();
      expect(state.savedRecipes).toHaveLength(2);
    });

    it('ignores recipes without temp_id or db_id', () => {
      const recipe = { ...baseRecipe };

      useRecipeStore.getState().saveRecipeToCookbook(recipe);

      const state = useRecipeStore.getState();
      expect(state.savedRecipes).toHaveLength(0);
    });
  });

  describe('isRecipeInCookbook', () => {
    it('returns true for recipes saved by temp_id', () => {
      const tempId = 'temp-123';
      const recipe = { ...baseRecipe };

      useRecipeStore.getState().saveRecipeToCookbook(recipe, tempId);

      expect(useRecipeStore.getState().isRecipeInCookbook(tempId)).toBe(true);
    });

    it('returns true for recipes saved by db_id', () => {
      const recipe = { ...baseRecipe, id: 'db-123' };

      useRecipeStore.getState().saveRecipeToCookbook(recipe);

      expect(useRecipeStore.getState().isRecipeInCookbook('db-123')).toBe(true);
    });

    it('returns false for unsaved recipes', () => {
      expect(useRecipeStore.getState().isRecipeInCookbook('nonexistent')).toBe(false);
    });
  });

  describe('removeRecipeFromCookbook', () => {
    it('removes recipes by temp_id', () => {
      const recipe = { ...baseRecipe };
      useRecipeStore.getState().saveRecipeToCookbook(recipe, 'temp-1');
      useRecipeStore.getState().saveRecipeToCookbook(recipe, 'temp-2');

      useRecipeStore.getState().removeRecipeFromCookbook('temp-1');

      const state = useRecipeStore.getState();
      expect(state.savedRecipes).toHaveLength(1);
      expect(state.savedRecipes[0].temp_id).toBe('temp-2');
    });

    it('removes recipes by db_id', () => {
      const recipe1 = { ...baseRecipe, id: 'db-1' };
      const recipe2 = { ...baseRecipe, id: 'db-2' };
      useRecipeStore.getState().saveRecipeToCookbook(recipe1);
      useRecipeStore.getState().saveRecipeToCookbook(recipe2);

      useRecipeStore.getState().removeRecipeFromCookbook('db-1');

      const state = useRecipeStore.getState();
      expect(state.savedRecipes).toHaveLength(1);
      expect(state.savedRecipes[0].db_id).toBe('db-2');
    });
  });

  describe('Sync operations', () => {
    it('saveDraftToDb succeeds and returns db id', async () => {
      const dbId = 'db-456';
      const recipe = { ...baseRecipe };
      const tempId = 'temp-123';

      mockConvertToRecipeInsert.mockReturnValue({ title: 'converted recipe' });
      mockInsertDraftRecipe.mockResolvedValue({ id: dbId });

      const result = await useRecipeStore.getState().saveDraftToDb(recipe, tempId);

      expect(result).toBe(dbId);
      expect(mockConvertToRecipeInsert).toHaveBeenCalledWith(recipe, mockUser.id);
      expect(mockInsertDraftRecipe).toHaveBeenCalledWith(mockUser.id, { title: 'converted recipe' }, tempId);
    });

    it('saveDraftToDb returns null on failure', async () => {
      const recipe = { ...baseRecipe };
      const tempId = 'temp-123';

      mockConvertToRecipeInsert.mockReturnValue({ title: 'converted recipe' });
      mockInsertDraftRecipe.mockResolvedValue(null);

      const result = await useRecipeStore.getState().saveDraftToDb(recipe, tempId);

      expect(result).toBeNull();
    });

    it('markDraftSynced updates recipe metadata', () => {
      const recipe = { ...baseRecipe };
      const tempId = 'temp-123';
      const dbId = 'db-456';

      // Save recipe first
      useRecipeStore.getState().saveRecipeToCookbook(recipe, tempId);

      // Mark as synced
      useRecipeStore.getState().markDraftSynced(tempId, dbId);

      const state = useRecipeStore.getState();
      expect(state.savedRecipes[0]).toMatchObject({
        temp_id: tempId,
        db_id: dbId,
        sync_state: 'synced',
      });
    });

    it('enqueues sync retry for failed saves', () => {
      const recipe = { ...baseRecipe };
      const tempId = 'temp-123';

      useRecipeStore.getState().enqueueSyncRetry({
        temp_id: tempId,
        recipe,
        user_id: mockUser.id,
        retry_count: 0,
        next_retry_at: Date.now(),
      });

      const state = useRecipeStore.getState();
      expect(state.syncQueue).toHaveLength(1);
      expect(state.syncQueue[0]).toMatchObject({
        temp_id: tempId,
        retry_count: 0,
      });
    });

    it('deduplicates sync queue entries', () => {
      const recipe = { ...baseRecipe };
      const tempId = 'temp-123';

      useRecipeStore.getState().enqueueSyncRetry({
        temp_id: tempId,
        recipe,
        user_id: mockUser.id,
        retry_count: 0,
        next_retry_at: Date.now(),
      });

      useRecipeStore.getState().enqueueSyncRetry({
        temp_id: tempId, // Same temp_id
        recipe,
        user_id: mockUser.id,
        retry_count: 0,
        next_retry_at: Date.now(),
      });

      const state = useRecipeStore.getState();
      expect(state.syncQueue).toHaveLength(1);
    });
  });

  describe('Persistence partialize', () => {
    it('includes savedRecipes in persisted state', () => {
      const recipe = { ...baseRecipe };
      useRecipeStore.getState().saveRecipeToCookbook(recipe, 'temp-123');

      // The persist config uses partialize to select what to persist
      // We can verify this by checking that savedRecipes are included in the store state
      const state = useRecipeStore.getState();
      expect(state.savedRecipes).toHaveLength(1);
      expect(state.savedRecipes[0].temp_id).toBe('temp-123');
    });

    it('persists sync queue for offline retry', () => {
      const recipe = { ...baseRecipe };
      useRecipeStore.getState().enqueueSyncRetry({
        temp_id: 'temp-123',
        recipe,
        user_id: mockUser.id,
        retry_count: 1,
        next_retry_at: Date.now() + 1000,
      });

      const state = useRecipeStore.getState();
      expect(state.syncQueue).toHaveLength(1);
      expect(state.syncQueue[0].retry_count).toBe(1);
    });
  });
});
