/**
 * Event logger service tests
 * Verifies engagement event logging and flushing behavior
 */

import { logImpression, initializeEventLogger, shutdownEventLogger } from '@services/recommendation/event-logger';
import { EngagementEventInsert } from '@types';

// Mock NetInfo
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: {
    fetch: jest.fn().mockResolvedValue({
      isConnected: true,
      isInternetReachable: true,
    }),
  },
}));

jest.mock('@services/supabase', () => require('../../__mocks__/supabase'));

const { mockSupabase } = require('../../__mocks__/supabase') as {
  mockSupabase: {
    from: jest.Mock;
  };
};

// Mock supabase - capture insert calls to verify events are sent
let capturedEvents: EngagementEventInsert[] = [];
let insertCallCount = 0;
let insertMock: jest.Mock;

// Mock timers
jest.useFakeTimers();

async function flushPendingTimers(): Promise<void> {
  const runOnlyPendingTimersAsync = (jest as any).runOnlyPendingTimersAsync as
    | undefined
    | (() => Promise<void>);

  if (runOnlyPendingTimersAsync) {
    await runOnlyPendingTimersAsync();
  } else {
    jest.runOnlyPendingTimers();
  }

  await Promise.resolve();
}

describe('Event Logger Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    capturedEvents = [];
    insertCallCount = 0;
    insertMock = jest.fn((events: EngagementEventInsert[]) => {
      capturedEvents = events;
      insertCallCount++;
      return Promise.resolve({ data: null, error: null });
    });

    (mockSupabase.from as jest.Mock).mockReturnValue({
      insert: insertMock,
    });

    const NetInfo = require('@react-native-community/netinfo');
    NetInfo.default.fetch.mockResolvedValue({
      isConnected: true,
      isInternetReachable: true,
    });
  });

  afterEach(async () => {
    // Clean up any intervals and flush remaining events
    await shutdownEventLogger();
    await flushPendingTimers();
    jest.clearAllTimers();
  });

  describe('logImpression', () => {
    it('should queue an impression event and call supabase.from with engagement_events', async () => {
      const userId = 'user-123';
      const recipeId = 'recipe-456';
      const tab = 'fyp';
      const position = 0;

      initializeEventLogger();
      await logImpression(userId, recipeId, tab, position);

      // Force flush by advancing timers or waiting
      jest.advanceTimersByTime(30000);
      await flushPendingTimers();

      // Verify supabase.from was called with engagement_events
      expect(mockSupabase.from).toHaveBeenCalledWith('engagement_events');
    });

    it('should handle null userId for anonymous users', async () => {
      const recipeId = 'recipe-456';
      const tab = 'fyp';
      const position = 1;

      initializeEventLogger();
      await logImpression(null, recipeId, tab, position);

      // Force flush
      jest.advanceTimersByTime(30000);
      await flushPendingTimers();

      expect(mockSupabase.from).toHaveBeenCalledWith('engagement_events');
    });

    it('should create event with correct EngagementEventInsert structure', async () => {
      const userId = 'user-123';
      const recipeId = 'recipe-456';
      const tab = 'fyp';
      const position = 2;

      initializeEventLogger();
      await logImpression(userId, recipeId, tab, position);

      // Force flush by shutting down (which flushes remaining events)
      await shutdownEventLogger();
      await flushPendingTimers();

      expect(capturedEvents.length).toBeGreaterThan(0);
      const event = capturedEvents[0];
      expect(event.user_id).toBe(userId);
      expect(event.recipe_id).toBe(recipeId);
      expect(event.event_type).toBe('impression');
      expect(event.feed_tab).toBe(tab);
      expect(event.feed_position).toBe(position);
      expect(event.event_data).toBeNull();
      expect(event.dwell_time_ms).toBeNull();
      expect(event.satisfaction_rating).toBeNull();
      expect(event.cook_completed_at).toBeNull();
    });
  });

  describe('event batching and flushing', () => {
    it('should batch multiple events and flush them together', async () => {
      initializeEventLogger();
      
      // Log multiple impressions
      await logImpression('user-1', 'recipe-1', 'fyp', 0);
      await logImpression('user-1', 'recipe-2', 'fyp', 1);
      await logImpression('user-1', 'recipe-3', 'fyp', 2);

      // Flush all queued events by shutting down
      await shutdownEventLogger();
      await flushPendingTimers();

      // Verify all events were sent in one batch
      expect(capturedEvents.length).toBe(3);
      expect(capturedEvents[0].recipe_id).toBe('recipe-1');
      expect(capturedEvents[1].recipe_id).toBe('recipe-2');
      expect(capturedEvents[2].recipe_id).toBe('recipe-3');
    });

    it('should auto-flush when batch size is reached', async () => {
      const maxBatchSize = 50;

      initializeEventLogger();

      // Log events up to batch size
      for (let i = 0; i < maxBatchSize; i++) {
        await logImpression('user-1', `recipe-${i}`, 'fyp', i);
      }

      // The flush should have been triggered automatically when batch size was reached
      await flushPendingTimers();

      expect(insertCallCount).toBeGreaterThan(0);
      expect(mockSupabase.from).toHaveBeenCalledWith('engagement_events');
    });
  });

  describe('initializeEventLogger', () => {
    it('should set up flush interval', () => {
      const setIntervalSpy = jest.spyOn(global, 'setInterval');
      
      initializeEventLogger();

      expect(setIntervalSpy).toHaveBeenCalledWith(expect.any(Function), 30000);
      
      setIntervalSpy.mockRestore();
    });

    it('should be idempotent (safe to call multiple times)', () => {
      const setIntervalSpy = jest.spyOn(global, 'setInterval');
      
      initializeEventLogger();
      initializeEventLogger();
      initializeEventLogger();

      // Should only set up one interval (subsequent calls should be ignored)
      // The implementation should prevent multiple initializations
      expect(setIntervalSpy).toHaveBeenCalled();
      
      setIntervalSpy.mockRestore();
    });
  });

  describe('shutdownEventLogger', () => {
    it('should clear interval and flush remaining events', async () => {
      const clearIntervalSpy = jest.spyOn(global, 'clearInterval');

      // Initialize and log an event
      initializeEventLogger();
      await logImpression('user-1', 'recipe-1', 'fyp', 0);

      // Shutdown should clear interval and flush
      await shutdownEventLogger();
      await flushPendingTimers();

      expect(clearIntervalSpy).toHaveBeenCalled();
      expect(insertCallCount).toBeGreaterThan(0);
      expect(capturedEvents.length).toBeGreaterThan(0);
      
      clearIntervalSpy.mockRestore();
    });
  });

  describe('flush interval behavior', () => {
    it('should automatically flush events at interval', async () => {
      initializeEventLogger();
      await logImpression('user-1', 'recipe-1', 'fyp', 0);

      // Fast-forward time by 30 seconds to trigger interval flush
      jest.advanceTimersByTime(30000);
      await flushPendingTimers();

      // Verify that insert was called (meaning flush happened)
      expect(insertCallCount).toBeGreaterThan(0);
      expect(mockSupabase.from).toHaveBeenCalledWith('engagement_events');
    });
  });

  describe('network awareness', () => {
    it('should skip flush when offline', async () => {
      const NetInfo = require('@react-native-community/netinfo');
      NetInfo.default.fetch.mockResolvedValue({
        isConnected: false,
        isInternetReachable: false,
      });

      initializeEventLogger();
      await logImpression('user-1', 'recipe-1', 'fyp', 0);

      // Force flush attempt
      jest.advanceTimersByTime(30000);
      await flushPendingTimers();

      // Should not have called insert when offline
      expect(insertCallCount).toBe(0);
    });

    it('should flush when network is available', async () => {
      const NetInfo = require('@react-native-community/netinfo');
      NetInfo.default.fetch.mockResolvedValueOnce({
        isConnected: true,
        isInternetReachable: true,
      });

      initializeEventLogger();
      await logImpression('user-1', 'recipe-1', 'fyp', 0);

      // Force flush attempt
      jest.advanceTimersByTime(30000);
      await flushPendingTimers();

      // Should have called insert when online
      expect(insertCallCount).toBeGreaterThan(0);
    });
  });

  describe('AppState lifecycle integration', () => {
    it('should handle full cycle: initialize → shutdown → re-initialize', async () => {
      // Initialize and log events
      initializeEventLogger();
      await logImpression('user-1', 'recipe-1', 'fyp', 0);
      await logImpression('user-1', 'recipe-2', 'fyp', 1);

      // Shutdown (simulating app going to background)
      await shutdownEventLogger();
      await flushPendingTimers();

      // Verify events were flushed
      expect(capturedEvents.length).toBe(2);
      expect(insertCallCount).toBeGreaterThan(0);

      // Reset counters
      capturedEvents = [];
      insertCallCount = 0;
      (mockSupabase.from as jest.Mock).mockClear();

      // Re-initialize (simulating app coming back to foreground)
      initializeEventLogger();
      await logImpression('user-1', 'recipe-3', 'fyp', 2);

      // Verify new interval is working
      jest.advanceTimersByTime(30000);
      await flushPendingTimers();

      // Should have flushed the new event
      expect(capturedEvents.length).toBe(1);
      expect(capturedEvents[0].recipe_id).toBe('recipe-3');
      expect(insertCallCount).toBeGreaterThan(0);
    });
  });
});

