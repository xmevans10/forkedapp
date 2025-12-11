/**
 * Tests for ai-generate-image shim that enqueues jobs
 */

import { createClient } from 'jsr:@supabase/supabase-js@2';

// Mock createClient
jest.mock('jsr:@supabase/supabase-js@2', () => ({
  createClient: jest.fn(),
}));

// Mock shared dependencies
jest.mock('../../_shared/subscriptions.ts', () => ({
  validateSubscriptionForFeature: jest.fn(),
  isUnlimited: jest.fn(),
}));

jest.mock('../../_shared/logger.ts', () => ({
  structuredLog: jest.fn(),
  hashUserId: jest.fn(),
}));

describe('ai-generate-image Shim', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should enqueue image job with normalized payload', async () => {
    // Mock Supabase client
    const mockSupabase = {
      auth: {
        getUser: jest.fn().mockResolvedValue({ data: { user: { id: 'user-123' } } }),
      },
    };

    const mockServiceClient = {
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
      .mockReturnValueOnce(mockServiceClient); // Service client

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
        feature: 'image_generate',
        cost: 1,
        provider: 'flux',
        payload: {
          prompt: 'Test image prompt',
          width: 512, // Should be normalized to 1024
          height: 512, // Should be normalized to 1024
          output_format: 'png',
          prompt_upsampling: false,
        },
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
    expect(mockSupabase.auth.getUser).toHaveBeenCalled();
    expect(mockServiceClient.from).toHaveBeenCalledWith('generation_jobs');
    expect(mockServiceClient.insert).toHaveBeenCalledWith({
      user_id: 'user-123',
      job_type: 'image',
      prompt: 'Test image prompt',
      options: {
        provider: 'flux',
        prompt: 'Test image prompt',
        width: 1024, // Normalized
        height: 1024, // Normalized
        output_format: 'png',
        prompt_upsampling: false,
        safety_tolerance: 2, // Added default
      },
      status: 'pending',
      metadata: {
        feature: 'image_generate',
        cost: 1,
        provider: 'flux',
        enqueued_at: expect.any(String),
      },
    });

    // Restore original serve
    Deno.serve = originalServe;
  });
});





