/**
 * Tests for enqueue-generation-job without caching
 */

import { createClient } from 'jsr:@supabase/supabase-js@2';

// Mock createClient
jest.mock('jsr:@supabase/supabase-js@2', () => ({
  createClient: jest.fn(),
}));

// Mock structured logging
jest.mock('../../_shared/logger.ts', () => ({
  structuredLog: jest.fn(),
  hashUserId: jest.fn((userId) => `hashed_${userId}`),
}));

describe('enqueue-generation-job (No Cache)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should fetch fresh context and log latency', async () => {
    // Mock Supabase clients
    const mockSupabase = {
      auth: {
        getUser: jest.fn().mockResolvedValue({ data: { user: { id: 'user-123' } } }),
      },
    };

    const mockServiceClient = {
      rpc: jest.fn()
        .mockResolvedValueOnce([{ allowed: true }]) // Rate limit check
        .mockResolvedValueOnce([{ allowed: true, tier: 'free' }]), // Context check
      from: jest.fn().mockReturnThis(),
      insert: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({
        data: { id: 'job-123' },
        error: null,
      }),
    };

    (createClient as jest.Mock)
      .mockReturnValueOnce(mockSupabase) // User client
      .mockReturnValueOnce(mockServiceClient) // Service client
      .mockReturnValueOnce(mockServiceClient); // Service client for context

    // Import the function after mocking
    const { serve } = await import('../index.ts');

    // Create a mock request
    const mockRequest = new Request('http://localhost', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer test-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        job_type: 'text',
        prompt: 'Test prompt',
        feature: 'recipe_package',
        cost: 1,
      }),
    });

    // Mock the Deno.serve call
    let response: Response;
    const originalServe = Deno.serve;
    Deno.serve = jest.fn((handler) => {
      response = handler(mockRequest);
    });

    // Call the function
    await serve(mockRequest);

    // Assertions
    expect(mockServiceClient.rpc).toHaveBeenCalledWith('get_user_generation_context', {
      p_user_id: 'user-123',
      p_feature: 'recipe_package',
      p_cost: 1,
    });

    // Check that structured logging was called for latency
    const { structuredLog } = require('../../_shared/logger.ts');
    expect(structuredLog).toHaveBeenCalledWith('context_fetch_latency', expect.objectContaining({
      duration_ms: expect.any(Number),
      user_id: 'hashed_user-123',
      feature: 'recipe_package',
      cost: 1,
    }));

    // Restore original serve
    Deno.serve = originalServe;
  });
});





