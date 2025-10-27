import { RecipeAnalytics } from '../utils/analytics';

// Mock the telemetry module
jest.mock('../utils/telemetry', () => ({
  logTelemetry: jest.fn(),
}));

import { logTelemetry } from '../utils/telemetry';

describe('RecipeAnalytics', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    RecipeAnalytics.clearImpressionTracking();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('trackImpression', () => {
    it('should debounce impression tracking', () => {
      const event = {
        recipe_id: 'recipe-1',
        recipe_title: 'Test Recipe',
        tab: 'foryou' as const,
        position: 0,
        timestamp: Date.now(),
      };

      // Call multiple times quickly
      RecipeAnalytics.trackImpression(event);
      RecipeAnalytics.trackImpression(event);
      RecipeAnalytics.trackImpression(event);

      // Should not have logged yet due to debouncing
      expect(logTelemetry).not.toHaveBeenCalled();

      // Fast-forward past debounce timeout
      jest.advanceTimersByTime(500);

      // Should have logged once
      expect(logTelemetry).toHaveBeenCalledTimes(1);
      expect(logTelemetry).toHaveBeenCalledWith('recipe_impression', expect.objectContaining({
        recipe_id: 'recipe-1',
        recipe_title: 'Test Recipe',
        tab: 'foryou',
        position: 0,
      }));
    });

    it('should not track duplicate impressions', () => {
      const event = {
        recipe_id: 'recipe-1',
        recipe_title: 'Test Recipe',
        tab: 'foryou' as const,
        position: 0,
        timestamp: Date.now(),
      };

      // First impression
      RecipeAnalytics.trackImpression(event);
      jest.advanceTimersByTime(500);
      expect(logTelemetry).toHaveBeenCalledTimes(1);

      // Second impression should be ignored
      RecipeAnalytics.trackImpression(event);
      jest.advanceTimersByTime(500);
      expect(logTelemetry).toHaveBeenCalledTimes(1);
    });
  });

  describe('trackAction', () => {
    it('should track recipe actions', () => {
      const event = {
        recipe_id: 'recipe-1',
        recipe_title: 'Test Recipe',
        user_id: 'user-1',
        timestamp: Date.now(),
        action: 'like' as const,
        metadata: { source: 'feed' },
      };

      RecipeAnalytics.trackAction(event);

      expect(logTelemetry).toHaveBeenCalledWith('recipe_action', expect.objectContaining({
        recipe_id: 'recipe-1',
        recipe_title: 'Test Recipe',
        action: 'like',
        user_id: 'user-1',
        metadata: { source: 'feed' },
      }));
    });
  });

  describe('trackSearch', () => {
    it('should track search events', () => {
      const event = {
        query: 'pasta',
        results_count: 15,
        user_id: 'user-1',
        timestamp: Date.now(),
        filters: { dietary: 'vegetarian' },
      };

      RecipeAnalytics.trackSearch(event);

      expect(logTelemetry).toHaveBeenCalledWith('recipe_search', expect.objectContaining({
        query: 'pasta',
        results_count: 15,
        user_id: 'user-1',
        filters: { dietary: 'vegetarian' },
      }));
    });
  });

  describe('trackGeneration', () => {
    it('should track successful recipe generation', () => {
      const event = {
        prompt: 'Create a healthy pasta dish',
        style: 'italian',
        dietary_tags: ['vegetarian'],
        servings: 4,
        user_id: 'user-1',
        timestamp: Date.now(),
        generation_time_ms: 2500,
        success: true,
      };

      RecipeAnalytics.trackGeneration(event);

      expect(logTelemetry).toHaveBeenCalledWith('recipe_generation', expect.objectContaining({
        prompt: 'Create a healthy pasta dish',
        style: 'italian',
        dietary_tags: ['vegetarian'],
        servings: 4,
        success: true,
        generation_time_ms: 2500,
      }));
    });

    it('should track failed recipe generation', () => {
      const event = {
        prompt: 'Create a healthy pasta dish',
        user_id: 'user-1',
        timestamp: Date.now(),
        success: false,
        error_message: 'API timeout',
      };

      RecipeAnalytics.trackGeneration(event);

      expect(logTelemetry).toHaveBeenCalledWith('recipe_generation', expect.objectContaining({
        prompt: 'Create a healthy pasta dish',
        success: false,
        error_message: 'API timeout',
      }));
    });
  });

  describe('convenience methods', () => {
    it('should track cooking start', () => {
      RecipeAnalytics.trackCookingStart('recipe-1', 'Test Recipe', 'user-1');

      expect(logTelemetry).toHaveBeenCalledWith('recipe_action', expect.objectContaining({
        recipe_id: 'recipe-1',
        recipe_title: 'Test Recipe',
        action: 'cook_start',
        user_id: 'user-1',
      }));
    });

    it('should track cooking complete', () => {
      RecipeAnalytics.trackCookingComplete('recipe-1', 'Test Recipe', 'user-1', { steps_completed: 5 });

      expect(logTelemetry).toHaveBeenCalledWith('recipe_action', expect.objectContaining({
        recipe_id: 'recipe-1',
        recipe_title: 'Test Recipe',
        action: 'cook_complete',
        user_id: 'user-1',
        metadata: { steps_completed: 5 },
      }));
    });

    it('should track like actions', () => {
      RecipeAnalytics.trackLike('recipe-1', 'Test Recipe', true, 'user-1');

      expect(logTelemetry).toHaveBeenCalledWith('recipe_action', expect.objectContaining({
        recipe_id: 'recipe-1',
        recipe_title: 'Test Recipe',
        action: 'like',
        user_id: 'user-1',
      }));

      RecipeAnalytics.trackLike('recipe-1', 'Test Recipe', false, 'user-1');

      expect(logTelemetry).toHaveBeenCalledWith('recipe_action', expect.objectContaining({
        action: 'unlike',
      }));
    });

    it('should track save actions', () => {
      RecipeAnalytics.trackSave('recipe-1', 'Test Recipe', true, 'user-1');

      expect(logTelemetry).toHaveBeenCalledWith('recipe_action', expect.objectContaining({
        action: 'save',
      }));

      RecipeAnalytics.trackSave('recipe-1', 'Test Recipe', false, 'user-1');

      expect(logTelemetry).toHaveBeenCalledWith('recipe_action', expect.objectContaining({
        action: 'unsave',
      }));
    });

    it('should track share actions', () => {
      RecipeAnalytics.trackShare('recipe-1', 'Test Recipe', 'user-1', 'native');

      expect(logTelemetry).toHaveBeenCalledWith('recipe_action', expect.objectContaining({
        action: 'share',
        metadata: { share_method: 'native' },
      }));
    });

    it('should track remix actions', () => {
      RecipeAnalytics.trackRemix('recipe-1', 'Test Recipe', 'Make it vegan', 'user-1');

      expect(logTelemetry).toHaveBeenCalledWith('recipe_action', expect.objectContaining({
        action: 'remix',
        metadata: { remix_prompt: 'Make it vegan' },
      }));
    });

    it('should track view actions', () => {
      RecipeAnalytics.trackView('recipe-1', 'Test Recipe', 'user-1', 'feed');

      expect(logTelemetry).toHaveBeenCalledWith('recipe_action', expect.objectContaining({
        action: 'view',
        metadata: { source: 'feed' },
      }));
    });
  });

  describe('clearImpressionTracking', () => {
    it('should clear all impression tracking', () => {
      const event = {
        recipe_id: 'recipe-1',
        recipe_title: 'Test Recipe',
        tab: 'foryou' as const,
        position: 0,
        timestamp: Date.now(),
      };

      RecipeAnalytics.trackImpression(event);
      RecipeAnalytics.clearImpressionTracking();

      // Fast-forward past debounce timeout
      jest.advanceTimersByTime(500);

      // Should not have logged due to clearing
      expect(logTelemetry).not.toHaveBeenCalled();
    });
  });

  describe('getSessionId', () => {
    it('should return a session ID', () => {
      const sessionId = RecipeAnalytics.getSessionId();
      expect(typeof sessionId).toBe('string');
      expect(sessionId.length).toBeGreaterThan(0);
    });
  });
});
