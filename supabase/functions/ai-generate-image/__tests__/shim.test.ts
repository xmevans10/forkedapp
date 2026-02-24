/**
 * Tests for ai-generate-image shim that enqueues jobs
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

// Mock shared dependencies
jest.mock('../../_shared/subscriptions.ts', () => ({
  getUserEntitlement: jest.fn(),
  isUnlimited: jest.fn(),
}));

jest.mock('../../_shared/logger.ts', () => ({
  structuredLog: jest.fn(),
  hashUserId: jest.fn(),
}));

const { createClient } = require('jsr:@supabase/supabase-js@2');
const { getUserEntitlement, isUnlimited } = require('../../_shared/subscriptions.ts');

const setDenoGlobal = () => {
  (globalThis as any).Deno = {
    env: {
      get: jest.fn(() => 'test'),
    },
    serve: jest.fn(),
  };
};

describe('ai-generate-image Shim', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should enqueue image job with normalized payload', async () => {
    setDenoGlobal();

    (getUserEntitlement as jest.Mock).mockResolvedValue({ tier: 'unlimited' });
    (isUnlimited as jest.Mock).mockReturnValue(true);

    // Mock Supabase client
    const mockSupabase = {
      auth: {
        getUser: jest.fn().mockResolvedValue({ data: { user: { id: 'user-123' } } }),
      },
    };

    const mockRateLimitClient = {
      from: jest.fn(() => ({
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            single: jest.fn().mockResolvedValue({ data: null, error: null }),
          })),
        })),
        update: jest.fn().mockResolvedValue({ error: null }),
        insert: jest.fn().mockResolvedValue({ error: null }),
      })),
    };

    const mockInsert = jest.fn(() => ({
      select: jest.fn(() => ({
        single: jest.fn().mockResolvedValue({
          data: { id: 'job-123' },
          error: null,
        }),
      })),
    }));

    const mockServiceClient = {
      from: jest.fn(() => ({
        insert: mockInsert,
      })),
    };

    (createClient as jest.Mock)
      .mockReturnValueOnce(mockSupabase) // User client
      .mockReturnValueOnce(mockRateLimitClient) // Rate limit client
      .mockReturnValueOnce(mockServiceClient); // Service client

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

    let handler: ((req: Request) => Response | Promise<Response>) | null = null;
    (globalThis as any).Deno.serve = jest.fn((serveHandler: any) => {
      handler = serveHandler;
    });

    // Import the function after mocking to register handler
    require('../index.ts');
    expect(handler).toBeTruthy();

    // Call the handler
    await handler?.(mockRequest);

    // Assertions
    expect(mockSupabase.auth.getUser).toHaveBeenCalled();
    expect(mockServiceClient.from).toHaveBeenCalledWith('generation_jobs');
    expect(mockInsert).toHaveBeenCalledWith({
      user_id: 'user-123',
      job_type: 'image',
      prompt: 'Test image prompt',
      options: {
        provider: 'flux',
        prompt: 'Test image prompt',
        width: 512,
        height: 512,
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

  });
});


