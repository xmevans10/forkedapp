// Mocks must be at the very top before any imports

jest.mock('@services/timerNotifications', () => ({
  scheduleTimerNotification: jest.fn(),
  cancelTimerNotification: jest.fn(),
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

// Import after mocks
import { createCookingModeSlice } from '../cookingModeSlice';
import type { TimerState } from '../cookingModeSlice';
import { scheduleTimerNotification, cancelTimerNotification } from '@services/timerNotifications';

// Mock store functions
const mockSet = jest.fn();
const mockGet = jest.fn();

describe('Cooking Mode Timer Actions', () => {
  let slice: any;
  let mockScheduleTimerNotification: jest.MockedFunction<typeof scheduleTimerNotification>;
  let mockCancelTimerNotification: jest.MockedFunction<typeof cancelTimerNotification>;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();

    // Create a fresh slice for each test
    slice = createCookingModeSlice(mockSet, mockGet);

    // Make mockGet return the slice so get().completeTimer works
    mockGet.mockImplementation(() => slice);

    mockScheduleTimerNotification = scheduleTimerNotification as jest.MockedFunction<typeof scheduleTimerNotification>;
    mockCancelTimerNotification = cancelTimerNotification as jest.MockedFunction<typeof cancelTimerNotification>;

    // Setup mock return values
    mockScheduleTimerNotification.mockResolvedValue('notification-id-123');
    mockCancelTimerNotification.mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('resetTimer', () => {
    it('should reinitialize timer to initialDurationMs and reset status to idle', () => {
      const timerId = 'timer_step1';
      const initialTimer: TimerState = {
        id: timerId,
        stepId: 'step1',
        label: 'Test Timer',
        targetAt: Date.now() + 60000,
        remainingMs: 30000,
        initialDurationMs: 60000,
        lastTickedAt: Date.now(),
        status: 'running',
        notificationId: 'notification-123',
      };

      mockGet.mockImplementation(() => ({
        ...slice,
        timers: { [timerId]: initialTimer },
      }));

      slice.resetTimer(timerId);

      expect(mockCancelTimerNotification).toHaveBeenCalledWith('notification-123');
      expect(mockSet).toHaveBeenCalledWith({
        timers: {
          [timerId]: {
            ...initialTimer,
            remainingMs: 60000, // Reset to initialDurationMs
            status: 'idle',
            targetAt: null,
            lastTickedAt: expect.any(Number),
            notificationId: undefined, // Cleared
          },
        },
      });
    });

    it('should handle non-existent timer gracefully', () => {
      mockGet.mockImplementation(() => ({
        ...slice,
        timers: {},
      }));

      slice.resetTimer('non-existent-timer');

      expect(mockSet).not.toHaveBeenCalled();
      expect(mockCancelTimerNotification).not.toHaveBeenCalled();
    });
  });

  describe('startTimer', () => {
    it('should create timer with stepId and initialDurationMs, schedule notification', async () => {
      const timerId = 'timer_step1';
      const stepId = 'step1';
      const label = 'Test Timer';
      const durationMs = 60000;

      const mockTimers: Record<string, TimerState> = {};
      // Mock get() to return slice with timers
      mockGet.mockImplementation(() => ({
        ...slice,
        timers: mockTimers,
      }));

      const now = Date.now();
      jest.setSystemTime(now);

      slice.startTimer(timerId, stepId, label, durationMs);

      // Should update state immediately
      expect(mockSet).toHaveBeenCalledWith({
        timers: {
          [timerId]: {
            id: timerId,
            stepId,
            label,
            targetAt: now + durationMs,
            remainingMs: durationMs,
            initialDurationMs: durationMs,
            lastTickedAt: now,
            status: 'running',
          },
        },
      });

      // Should schedule notification
      expect(mockScheduleTimerNotification).toHaveBeenCalledWith(timerId, label, 60); // 60 seconds

      // Verify that notification scheduling was attempted
      // (The actual storage happens asynchronously via promise callback)
      expect(mockScheduleTimerNotification).toHaveBeenCalled();
    });

    it('should enforce timer ID pattern and use corrected ID', () => {
      const badTimerId = 'bad-id';
      const stepId = 'step1';
      const label = 'Test Timer';
      const durationMs = 60000;

      const mockTimers: Record<string, TimerState> = {};
      mockGet.mockImplementation(() => ({
        ...slice,
        timers: mockTimers,
      }));

      slice.startTimer(badTimerId, stepId, label, durationMs);

      // Should use corrected ID: timer_${stepId}
      expect(mockSet).toHaveBeenCalledWith({
        timers: {
          timer_step1: expect.objectContaining({
            id: 'timer_step1',
            stepId,
          }),
        },
      });
    });

    it('should preserve initialDurationMs when starting an existing timer', () => {
      const timerId = 'timer_step1';
      const stepId = 'step1';
      const existingTimer: TimerState = {
        id: timerId,
        stepId,
        label: 'Test Timer',
        targetAt: null,
        remainingMs: 30000,
        initialDurationMs: 60000, // Original duration
        lastTickedAt: Date.now(),
        status: 'idle',
      };

      mockGet.mockImplementation(() => ({
        ...slice,
        timers: { [timerId]: existingTimer },
      }));

      const now = Date.now();
      jest.setSystemTime(now);

      // Start timer with new duration (30 seconds)
      slice.startTimer(timerId, stepId, 'Test Timer', 30000);

      // Should preserve original initialDurationMs (60 seconds), not use new duration
      expect(mockSet).toHaveBeenCalledWith({
        timers: {
          [timerId]: expect.objectContaining({
            initialDurationMs: 60000, // Preserved from existing timer
            remainingMs: 30000, // New duration
          }),
        },
      });
    });

    it('should handle notification scheduling failure gracefully', async () => {
      mockScheduleTimerNotification.mockResolvedValue(null); // Failed to schedule

      const timerId = 'timer_step1';
      const stepId = 'step1';
      const label = 'Test Timer';
      const durationMs = 60000;

      mockGet.mockImplementation(() => ({
        ...slice,
        timers: {},
      }));

      slice.startTimer(timerId, stepId, label, durationMs);

      // Should still create timer even if notification fails
      expect(mockSet).toHaveBeenCalled();

      // Wait for async operation
      await Promise.resolve();

      // Should not store notification ID (notification scheduling failed)
      // Find the last call that sets notificationId
      const notificationIdCalls = mockSet.mock.calls.filter(call => 
        call[0]?.timers?.[timerId]?.notificationId !== undefined
      );
      expect(notificationIdCalls).toHaveLength(0);
    });
  });

  describe('pauseTimer', () => {
    it('should update timer state and cancel notification', () => {
      const timerId = 'timer_step1';
      const initialTimer: TimerState = {
        id: timerId,
        stepId: 'step1',
        label: 'Test Timer',
        targetAt: Date.now() + 60000,
        remainingMs: 60000,
        initialDurationMs: 60000,
        lastTickedAt: Date.now(),
        status: 'running',
        notificationId: 'notification-123',
      };

      mockGet.mockImplementation(() => ({
        ...slice,
        timers: { [timerId]: initialTimer },
      }));

      slice.pauseTimer(timerId);

      expect(mockCancelTimerNotification).toHaveBeenCalledWith('notification-123');
      expect(mockSet).toHaveBeenCalledWith({
        timers: {
          [timerId]: {
            ...initialTimer,
            remainingMs: expect.any(Number), // Will be less than initial due to elapsed time
            lastTickedAt: expect.any(Number),
            status: 'paused',
            notificationId: undefined,
          },
        },
      });
    });
  });

  describe('resumeTimer', () => {
    it('should resume paused timer and preserve initialDurationMs', async () => {
      const timerId = 'timer_step1';
      const pausedTimer: TimerState = {
        id: timerId,
        stepId: 'step1',
        label: 'Test Timer',
        targetAt: null,
        remainingMs: 30000, // 30 seconds remaining
        initialDurationMs: 60000, // Original 60 seconds
        lastTickedAt: Date.now(),
        status: 'paused',
      };

      // Mock get() to return slice with timers
      mockGet.mockImplementation(() => ({
        ...slice,
        timers: { [timerId]: pausedTimer },
      }));

      const now = Date.now();
      jest.setSystemTime(now);

      slice.resumeTimer(timerId);

      // Should schedule new notification
      expect(mockScheduleTimerNotification).toHaveBeenCalledWith(timerId, 'Test Timer', 30);

      // Should update timer in-place, preserving initialDurationMs
      expect(mockSet).toHaveBeenCalledWith({
        timers: {
          [timerId]: {
            ...pausedTimer,
            targetAt: now + 30000,
            lastTickedAt: now,
            status: 'running',
            // initialDurationMs preserved
          },
        },
      });

      // Simulate async notification storage
      // The promise resolves and calls set() again with notificationId
      let timerState = {
        ...pausedTimer,
        targetAt: now + 30000,
        lastTickedAt: now,
        status: 'running' as const,
      };
      
      mockGet.mockImplementation(() => ({
        ...slice,
        timers: { [timerId]: timerState },
      }));

      // Wait for async notification storage - flush promises
      await Promise.resolve();
      await Promise.resolve();

      // Verify that notification scheduling was attempted
      // (The actual storage happens asynchronously, so we verify the promise was created)
      expect(mockScheduleTimerNotification).toHaveBeenCalled();
    });

    it('should not resume non-paused timers', () => {
      const timerId = 'timer_step1';
      const runningTimer: TimerState = {
        id: timerId,
        stepId: 'step1',
        label: 'Test Timer',
        targetAt: Date.now() + 30000,
        remainingMs: 30000,
        initialDurationMs: 60000,
        lastTickedAt: Date.now(),
        status: 'running',
      };

      mockGet.mockImplementation(() => ({
        ...slice,
        timers: { [timerId]: runningTimer },
      }));

      slice.resumeTimer(timerId);

      // Should not update state
      expect(mockSet).not.toHaveBeenCalled();
      expect(mockScheduleTimerNotification).not.toHaveBeenCalled();
    });

    it('should handle non-existent timer gracefully', () => {
      mockGet.mockImplementation(() => ({
        ...slice,
        timers: {},
      }));

      slice.resumeTimer('non-existent-timer');

      expect(mockSet).not.toHaveBeenCalled();
      expect(mockScheduleTimerNotification).not.toHaveBeenCalled();
    });
  });

  describe('completeTimer', () => {
    it('should mark timer as completed and cancel notification', () => {
      const timerId = 'timer_step1';
      const initialTimer: TimerState = {
        id: timerId,
        stepId: 'step1',
        label: 'Test Timer',
        targetAt: Date.now() + 60000,
        remainingMs: 60000,
        initialDurationMs: 60000,
        lastTickedAt: Date.now(),
        status: 'running',
        notificationId: 'notification-123',
      };

      mockGet.mockImplementation(() => ({
        ...slice,
        timers: { [timerId]: initialTimer },
      }));

      slice.completeTimer(timerId);

      expect(mockCancelTimerNotification).toHaveBeenCalledWith('notification-123');
      expect(mockSet).toHaveBeenCalledWith({
        timers: {
          [timerId]: {
            ...initialTimer,
            status: 'completed',
            notificationId: undefined,
          },
        },
      });
    });
  });

  describe('getTimerRemainingMs', () => {
    it('should compute remaining time from targetAt for running timers', () => {
      const timerId = 'timer_step1';
      const now = Date.now();
      const targetAt = now + 30000; // 30 seconds from now

      const timer: TimerState = {
        id: timerId,
        stepId: 'step1',
        label: 'Test Timer',
        targetAt,
        remainingMs: 60000,
        initialDurationMs: 60000,
        lastTickedAt: now,
        status: 'running',
      };

      mockGet.mockImplementation(() => ({
        ...slice,
        timers: { [timerId]: timer },
      }));

      jest.setSystemTime(now + 10000); // Advance 10 seconds

      const remainingMs = slice.getTimerRemainingMs(timerId);

      expect(remainingMs).toBe(20000); // 30 - 10 = 20 seconds
    });

    it('should return stored remainingMs for paused/idle timers', () => {
      const timerId = 'timer_step1';
      const timer: TimerState = {
        id: timerId,
        stepId: 'step1',
        label: 'Test Timer',
        targetAt: null,
        remainingMs: 45000,
        initialDurationMs: 60000,
        lastTickedAt: Date.now(),
        status: 'paused',
      };

      mockGet.mockReturnValue({
        timers: { [timerId]: timer },
      });

      const remainingMs = slice.getTimerRemainingMs(timerId);

      expect(remainingMs).toBe(45000);
    });

    it('should return 0 for completed timers', () => {
      const timerId = 'timer_step1';
      const timer: TimerState = {
        id: timerId,
        stepId: 'step1',
        label: 'Test Timer',
        targetAt: null,
        remainingMs: 0,
        initialDurationMs: 60000,
        lastTickedAt: Date.now(),
        status: 'completed',
      };

      mockGet.mockReturnValue({
        timers: { [timerId]: timer },
      });

      const remainingMs = slice.getTimerRemainingMs(timerId);

      expect(remainingMs).toBe(0);
    });

    it('should auto-complete timer when computed remainingMs <= 0', () => {
      const timerId = 'timer_step1';
      const now = Date.now();
      const targetAt = now - 1000; // 1 second ago (expired)

      const timer: TimerState = {
        id: timerId,
        stepId: 'step1',
        label: 'Test Timer',
        targetAt,
        remainingMs: 60000,
        initialDurationMs: 60000,
        lastTickedAt: now,
        status: 'running',
        notificationId: 'notification-123',
      };

      // Mock get() to return slice (so get().completeTimer works) but also provide timers
      let callCount = 0;
      mockGet.mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          // First call: return slice with timers
          return { ...slice, timers: { [timerId]: timer } };
        }
        // Subsequent calls: return slice with updated timer
        return { ...slice, timers: { [timerId]: { ...timer, status: 'completed' as const } } };
      });

      jest.setSystemTime(now);

      const remainingMs = slice.getTimerRemainingMs(timerId);

      expect(remainingMs).toBe(0);
      // Should auto-complete by calling completeTimer
      expect(mockCancelTimerNotification).toHaveBeenCalledWith('notification-123');
      expect(mockSet).toHaveBeenCalledWith({
        timers: {
          [timerId]: {
            ...timer,
            status: 'completed',
            notificationId: undefined,
          },
        },
      });
    });

    it('should return 0 for non-existent timers', () => {
      mockGet.mockImplementation(() => ({
        ...slice,
        timers: {},
      }));

      const remainingMs = slice.getTimerRemainingMs('non-existent-timer');

      expect(remainingMs).toBe(0);
    });
  });

  describe('getTimersForStep', () => {
    it('should filter timers by stepId', () => {
      const stepId = 'step1';
      const timers: Record<string, TimerState> = {
        timer_step1: {
          id: 'timer_step1',
          stepId: 'step1',
          label: 'Timer 1',
          targetAt: null,
          remainingMs: 60000,
          initialDurationMs: 60000,
          lastTickedAt: Date.now(),
          status: 'idle',
        },
        timer_step2: {
          id: 'timer_step2',
          stepId: 'step2',
          label: 'Timer 2',
          targetAt: null,
          remainingMs: 30000,
          initialDurationMs: 30000,
          lastTickedAt: Date.now(),
          status: 'idle',
        },
        timer_step1_2: {
          id: 'timer_step1_2',
          stepId: 'step1',
          label: 'Timer 1-2',
          targetAt: null,
          remainingMs: 45000,
          initialDurationMs: 45000,
          lastTickedAt: Date.now(),
          status: 'idle',
        },
      };

      mockGet.mockImplementation(() => ({
        ...slice,
        timers,
      }));

      const stepTimers = slice.getTimersForStep(stepId);

      expect(stepTimers).toHaveLength(2);
      expect(stepTimers.map((t: TimerState) => t.id)).toEqual(['timer_step1', 'timer_step1_2']);
    });

    it('should return empty array when no timers for step', () => {
      mockGet.mockImplementation(() => ({
        ...slice,
        timers: {},
      }));

      const stepTimers = slice.getTimersForStep('non-existent-step');

      expect(stepTimers).toEqual([]);
    });
  });
});
