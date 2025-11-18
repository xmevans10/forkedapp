/**
 * Tests for cooking mode slice actions
 */

// Mock expo-linking FIRST - authStore imports auth.ts which uses these
jest.mock('expo-linking', () => ({
  makeRedirectUri: jest.fn(() => 'forked://auth/callback'),
  createURL: jest.fn(),
}));

jest.mock('expo-auth-session', () => ({
  makeRedirectUri: jest.fn(() => 'forked://auth/callback'),
  AuthRequest: jest.fn(),
  AuthSession: jest.fn(),
}));

// Mock supabase
jest.mock('@services/supabase', () => {
  const { mockSupabase } = require('../../../../__mocks__/supabase');
  return { supabase: mockSupabase };
});

// Mock timer notifications
jest.mock('@services/timerNotifications', () => ({
  scheduleTimerNotification: jest.fn(),
  cancelTimerNotification: jest.fn(),
}));

import { createCookingModeSlice, type CookingModeSlice } from '../cookingModeSlice';
import type { RecipeStore } from '../../index';

describe('cookingModeSlice', () => {
  let mockSet: jest.Mock;
  let mockGet: jest.Mock;
  let slice: CookingModeSlice;

  beforeEach(() => {
    mockSet = jest.fn();
    mockGet = jest.fn();
    slice = createCookingModeSlice(mockSet, mockGet);
  });

  describe('clearLocalHistory', () => {
    it('removes only local entries from completion history', () => {
      const completionHistory = [
        {
          historyId: '1',
          recipeId: 'r1',
          completedAt: Date.now(),
          durationMs: 1000,
          source: 'local' as const,
          supabaseSyncState: 'pending' as const,
        },
        {
          historyId: '2',
          recipeId: 'r2',
          completedAt: Date.now(),
          durationMs: 2000,
          source: 'local' as const,
          supabaseSyncState: 'syncing' as const,
        },
        {
          historyId: '3',
          recipeId: 'r3',
          completedAt: Date.now(),
          durationMs: 3000,
          source: 'synced' as const,
          supabaseSyncState: 'synced' as const,
        },
        {
          historyId: '4',
          recipeId: 'r4',
          completedAt: Date.now(),
          durationMs: 4000,
          source: 'local' as const,
          supabaseSyncState: 'synced' as const,
        },
      ];

      mockGet.mockReturnValue({ completionHistory });

      slice.clearLocalHistory();

      expect(mockSet).toHaveBeenCalledWith({
        completionHistory: [
          {
            historyId: '3',
            recipeId: 'r3',
            completedAt: completionHistory[2].completedAt,
            durationMs: 3000,
            source: 'synced' as const,
            supabaseSyncState: 'synced' as const,
          },
          {
            historyId: '4',
            recipeId: 'r4',
            completedAt: completionHistory[3].completedAt,
            durationMs: 4000,
            source: 'local' as const,
            supabaseSyncState: 'synced' as const,
          },
        ],
      });
    });

    it('keeps entries where supabaseSyncState is synced regardless of source', () => {
      const completionHistory = [
        {
          historyId: '1',
          recipeId: 'r1',
          completedAt: Date.now(),
          durationMs: 1000,
          source: 'local' as const,
          supabaseSyncState: 'synced' as const,
        },
        {
          historyId: '2',
          recipeId: 'r2',
          completedAt: Date.now(),
          durationMs: 2000,
          source: 'synced' as const,
          supabaseSyncState: 'synced' as const,
        },
      ];

      mockGet.mockReturnValue({ completionHistory });

      slice.clearLocalHistory();

      expect(mockSet).toHaveBeenCalledWith({
        completionHistory: completionHistory,
      });
    });

    it('clears all entries when all are local and unsynced', () => {
      const completionHistory = [
        {
          historyId: '1',
          recipeId: 'r1',
          completedAt: Date.now(),
          durationMs: 1000,
          source: 'local' as const,
          supabaseSyncState: 'pending' as const,
        },
        {
          historyId: '2',
          recipeId: 'r2',
          completedAt: Date.now(),
          durationMs: 2000,
          source: 'local' as const,
          supabaseSyncState: 'failed' as const,
        },
      ];

      mockGet.mockReturnValue({ completionHistory });

      slice.clearLocalHistory();

      expect(mockSet).toHaveBeenCalledWith({
        completionHistory: [],
      });
    });

    it('handles empty completion history', () => {
      const completionHistory: any[] = [];

      mockGet.mockReturnValue({ completionHistory });

      slice.clearLocalHistory();

      expect(mockSet).toHaveBeenCalledWith({
        completionHistory: [],
      });
    });

    it('handles mixed sync states correctly', () => {
      const completionHistory = [
        {
          historyId: '1',
          recipeId: 'r1',
          completedAt: Date.now(),
          durationMs: 1000,
          source: 'local' as const,
          supabaseSyncState: 'pending' as const,
        },
        {
          historyId: '2',
          recipeId: 'r2',
          completedAt: Date.now(),
          durationMs: 2000,
          source: 'local' as const,
          supabaseSyncState: 'syncing' as const,
        },
        {
          historyId: '3',
          recipeId: 'r3',
          completedAt: Date.now(),
          durationMs: 3000,
          source: 'synced' as const,
          supabaseSyncState: 'synced' as const,
        },
        {
          historyId: '4',
          recipeId: 'r4',
          completedAt: Date.now(),
          durationMs: 4000,
          source: 'local' as const,
          supabaseSyncState: 'synced' as const,
        },
        {
          historyId: '5',
          recipeId: 'r5',
          completedAt: Date.now(),
          durationMs: 5000,
          source: 'local' as const,
          supabaseSyncState: 'failed' as const,
        },
      ];

      mockGet.mockReturnValue({ completionHistory });

      slice.clearLocalHistory();

      expect(mockSet).toHaveBeenCalledWith({
        completionHistory: [
          completionHistory[2], // source: 'synced', supabaseSyncState: 'synced'
          completionHistory[3], // source: 'local', supabaseSyncState: 'synced'
        ],
      });
    });
  });
});
