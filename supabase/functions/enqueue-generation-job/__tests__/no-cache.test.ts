/**
 * Tests for enqueue-generation-job without caching
 */

// Mock createClient
jest.mock(
  'jsr:@supabase/supabase-js@2',
  () => ({
    createClient: jest.fn(),
  }),
  { virtual: true }
);

jest.mock('jsr:@supabase/functions-js/edge-runtime.d.ts', () => ({}), { virtual: true });

// Mock structured logging
jest.mock('../../_shared/logger.ts', () => ({
  structuredLog: jest.fn(),
  hashUserId: jest.fn((userId) => `hashed_${userId}`),
}));

describe('enqueue-generation-job (No Cache)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (globalThis as any).Deno = {
      env: {
        get: jest.fn(() => 'test'),
      },
      serve: jest.fn(),
    };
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
        .mockResolvedValueOnce({ data: [{ allowed: true }], error: null }) // Rate limit check
        .mockResolvedValueOnce({ data: [{ allowed: true, tier: 'free' }], error: null }), // Context check
      from: jest.fn().mockReturnThis(),
      insert: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({
        data: { id: 'job-123' },
        error: null,
      }),
    };

    const { createClient } = require('jsr:@supabase/supabase-js@2');
    (createClient as jest.Mock)
      .mockReturnValueOnce(mockSupabase) // User client
      .mockReturnValueOnce(mockServiceClient) // Service client
      .mockReturnValueOnce(mockServiceClient); // Service client for context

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

    let handler: ((req: Request) => Response | Promise<Response>) | null = null;
    (globalThis as any).Deno.serve = jest.fn((serveHandler: any) => {
      handler = serveHandler;
    });

    require('../index.ts');
    expect(handler).toBeTruthy();
    await handler?.(mockRequest);

    // Assertions
    expect(mockServiceClient.rpc).toHaveBeenCalledWith('get_user_generation_context', {
      p_user_id: 'user-123',
      p_feature: 'recipe_package',
      p_cost: 1,
      p_tz_offset_minutes: 0,
    });

    // Check that structured logging was called for latency
    const { structuredLog } = require('../../_shared/logger.ts');
    expect(structuredLog).toHaveBeenCalledWith('context_fetch_latency', expect.objectContaining({
      duration_ms: expect.any(Number),
      user_id: 'hashed_user-123',
      feature: 'recipe_package',
      cost: 1,
    }));

  });
});


