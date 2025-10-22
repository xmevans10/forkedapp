/**
 * Tests for billing service
 * Ensures quota checks, usage logging, and tier configurations work correctly
 */

import {
  getUserEntitlement,
  checkQuota,
  checkImageQuota,
  getUserUsage,
  logUsage,
  getTierConfig,
  getAllTierConfigs,
  calculateRecipeCost,
  calculateImageCost,
} from '../billing';

// Mock Supabase
jest.mock('../supabase', () => ({
  supabase: {
    from: jest.fn(() => ({
      select: jest.fn(() => ({
        eq: jest.fn(() => ({
          single: jest.fn(),
        })),
      })),
      insert: jest.fn(),
      upsert: jest.fn(),
    })),
    rpc: jest.fn(),
    functions: {
      invoke: jest.fn(),
    },
  },
}));

describe('Billing Service', () => {
  describe('Cost Calculations', () => {
    test('calculateRecipeCost returns correct cost for typical recipe', () => {
      // Typical recipe: ~3K input tokens, ~9K output tokens
      const cost = calculateRecipeCost(3000, 9000);
      
      // Expected: (3000 / 1M * 0.35) + (9000 / 1M * 0.53)
      // = 0.00105 + 0.00477 = 0.00582
      expect(cost).toBeCloseTo(0.00582, 5);
    });

    test('calculateRecipeCost handles zero tokens', () => {
      const cost = calculateRecipeCost(0, 0);
      expect(cost).toBe(0);
    });

    test('calculateRecipeCost handles large token counts', () => {
      const cost = calculateRecipeCost(50000, 150000);
      
      // Expected: (50000 / 1M * 0.35) + (150000 / 1M * 0.53)
      // = 0.0175 + 0.0795 = 0.097
      expect(cost).toBeCloseTo(0.097, 4);
    });

    test('calculateImageCost returns fixed cost', () => {
      const cost = calculateImageCost();
      expect(cost).toBe(0.40);
    });
  });

  describe('Quota Checks', () => {
    test('checkQuota should call database function', async () => {
      const { supabase } = require('../supabase');
      const mockRpc = jest.fn(() => ({
        single: jest.fn(() => Promise.resolve({
          data: {
            allowed: true,
            reason: null,
            recipes_used: 5,
            recipes_quota: 10,
            images_used: 2,
            images_quota: 3,
          },
          error: null,
        })),
      }));
      supabase.rpc = mockRpc;

      const { quotaCheck, error } = await checkQuota('user-123');

      expect(mockRpc).toHaveBeenCalledWith('can_user_generate_recipe', {
        p_user_id: 'user-123',
      });
      expect(error).toBeNull();
      expect(quotaCheck).not.toBeNull();
      expect(quotaCheck?.allowed).toBe(true);
      expect(quotaCheck?.recipes_used).toBe(5);
    });

    test('checkQuota returns error when quota exceeded', async () => {
      const { supabase } = require('../supabase');
      const mockRpc = jest.fn(() => ({
        single: jest.fn(() => Promise.resolve({
          data: {
            allowed: false,
            reason: 'recipe_quota_exceeded',
            recipes_used: 10,
            recipes_quota: 10,
            images_used: 2,
            images_quota: 3,
          },
          error: null,
        })),
      }));
      supabase.rpc = mockRpc;

      const { quotaCheck, error } = await checkQuota('user-123');

      expect(error).toBeNull();
      expect(quotaCheck?.allowed).toBe(false);
      expect(quotaCheck?.reason).toBe('recipe_quota_exceeded');
    });

    test('checkImageQuota handles unlimited images', async () => {
      const { supabase } = require('../supabase');
      const mockRpc = jest.fn(() => ({
        single: jest.fn(() => Promise.resolve({
          data: {
            allowed: true,
            reason: null,
            images_used: 100,
            images_quota: 999999,
          },
          error: null,
        })),
      }));
      supabase.rpc = mockRpc;

      const { allowed, images_quota } = await checkImageQuota('pro-user');

      expect(allowed).toBe(true);
      expect(images_quota).toBe(999999);
    });
  });

  describe('Usage Logging', () => {
    test('logUsage should insert record into usage_logs table', async () => {
      const { supabase } = require('../supabase');
      const mockInsert = jest.fn(() => Promise.resolve({ data: null, error: null }));
      supabase.from = jest.fn(() => ({
        insert: mockInsert,
      }));

      const { error } = await logUsage('user-123', 'recipe_generated', {
        modelName: 'gemini-2.0-flash-lite',
        inputTokens: 3000,
        outputTokens: 9000,
        costUsd: 0.00582,
      });

      expect(error).toBeNull();
      expect(supabase.from).toHaveBeenCalledWith('usage_logs');
      expect(mockInsert).toHaveBeenCalled();
    });

    test('logUsage handles image generation event', async () => {
      const { supabase } = require('../supabase');
      const mockInsert = jest.fn(() => Promise.resolve({ data: null, error: null }));
      supabase.from = jest.fn(() => ({
        insert: mockInsert,
      }));

      const { error } = await logUsage('user-123', 'image_generated', {
        modelName: 'gemini-2.5-flash-image-preview',
        costUsd: 0.40,
      });

      expect(error).toBeNull();
      expect(mockInsert).toHaveBeenCalled();
    });
  });

  describe('Tier Configurations', () => {
    test('getTierConfig should return correct quotas for free tier', async () => {
      const { supabase } = require('../supabase');
      const mockRpc = jest.fn(() => ({
        single: jest.fn(() => Promise.resolve({
          data: {
            tier: 'free',
            recipes_quota: 10,
            images_quota: 3,
            unlimited_images: false,
            display_name: 'Free',
            price_monthly_usd: 0,
          },
          error: null,
        })),
      }));
      supabase.rpc = mockRpc;

      const { config, error } = await getTierConfig('free');

      expect(error).toBeNull();
      expect(config?.recipes_quota).toBe(10);
      expect(config?.images_quota).toBe(3);
      expect(config?.unlimited_images).toBe(false);
    });

    test('getTierConfig should return correct quotas for plus tier', async () => {
      const { supabase } = require('../supabase');
      const mockRpc = jest.fn(() => ({
        single: jest.fn(() => Promise.resolve({
          data: {
            tier: 'plus',
            recipes_quota: 100,
            images_quota: 30,
            unlimited_images: false,
            display_name: 'Plus',
            price_monthly_usd: 799,
          },
          error: null,
        })),
      }));
      supabase.rpc = mockRpc;

      const { config, error } = await getTierConfig('plus');

      expect(error).toBeNull();
      expect(config?.recipes_quota).toBe(100);
      expect(config?.images_quota).toBe(30);
      expect(config?.price_monthly_usd).toBe(799);
    });

    test('getTierConfig should return correct quotas for pro tier', async () => {
      const { supabase } = require('../supabase');
      const mockRpc = jest.fn(() => ({
        single: jest.fn(() => Promise.resolve({
          data: {
            tier: 'pro',
            recipes_quota: 500,
            images_quota: 999999,
            unlimited_images: true,
            display_name: 'Pro',
            price_monthly_usd: 1499,
          },
          error: null,
        })),
      }));
      supabase.rpc = mockRpc;

      const { config, error } = await getTierConfig('pro');

      expect(error).toBeNull();
      expect(config?.recipes_quota).toBe(500);
      expect(config?.unlimited_images).toBe(true);
    });
  });

  describe('Error Handling', () => {
    test('checkQuota handles database errors gracefully', async () => {
      const { supabase } = require('../supabase');
      const mockRpc = jest.fn(() => ({
        single: jest.fn(() => Promise.resolve({
          data: null,
          error: { message: 'Database connection failed' },
        })),
      }));
      supabase.rpc = mockRpc;

      const { quotaCheck, error } = await checkQuota('user-123');

      expect(quotaCheck).toBeNull();
      expect(error).not.toBeNull();
    });

    test('logUsage handles insert failures gracefully', async () => {
      const { supabase } = require('../supabase');
      const mockInsert = jest.fn(() => Promise.resolve({
        data: null,
        error: { message: 'Insert failed' },
      }));
      supabase.from = jest.fn(() => ({
        insert: mockInsert,
      }));

      const { error } = await logUsage('user-123', 'recipe_generated', {});

      expect(error).not.toBeNull();
    });
  });
});

