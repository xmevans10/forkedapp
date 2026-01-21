/**
 * Tests for ai-generate-image shim that enqueues jobs
 */

import { createClient } from 'jsr:@supabase/supabase-js@2';
import { validateSubscriptionForFeature, isUnlimited } from '../../_shared/subscriptions.ts';
import { structuredLog, hashUserId } from '../../_shared/logger.ts';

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
  hashUserId: jest.fn((id: string) => `hashed_${id}`),
}));

describe('ai-generate-image Shim', () => {
  let mockSupabase: any;
  let mockServiceClient: any;
  let mockRateLimitClient: any;

  beforeEach(() => {
    jest.clearAllMocks();

    // Default mock Supabase client for user auth
    mockSupabase = {
      auth: {
        getUser: jest.fn().mockResolvedValue({ 
          data: { user: { id: 'user-123' } },
          error: null,
        }),
      },
      rpc: jest.fn().mockResolvedValue({
        data: [{ allowed: true, tier: 'free' }],
        error: null,
      }),
    };

    // Default mock service client for job insertion
    mockServiceClient = {
      from: jest.fn().mockReturnThis(),
      insert: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({
        data: { id: 'job-123' },
        error: null,
      }),
      update: jest.fn().mockReturnThis(),
      eq: jest.fn().mockResolvedValue({ error: null }),
    };

    // Default mock service client for rate limiting
    mockRateLimitClient = {
      from: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({
        data: null, // No existing rate limit
        error: { code: 'PGRST116' }, // Not found error
      }),
      insert: jest.fn().mockResolvedValue({ error: null }),
    };

    (createClient as jest.Mock).mockImplementation((url: string, key: string) => {
      if (key.includes('service')) {
        // Return rate limit client first, then service client
        if (!mockRateLimitClient._used) {
          mockRateLimitClient._used = true;
          return mockRateLimitClient;
        }
        return mockServiceClient;
      }
      return mockSupabase;
    });
  });

  afterEach(() => {
    (mockRateLimitClient as any)._used = false;
  });

  const createMockRequest = (body: any) => {
    return new Request('http://localhost', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer test-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
  };

  it('should enqueue image job with normalized payload', async () => {
    (isUnlimited as jest.Mock).mockReturnValue(false);

    const mockRequest = createMockRequest({
      feature: 'recipe_package',
      cost: 1,
      provider: 'flux',
      payload: {
        prompt: 'Test image prompt',
        width: 512,
        height: 512,
        output_format: 'png',
        prompt_upsampling: false,
      },
    });

    const handler = (await import('../index.ts')).default;
    const response = await handler(mockRequest);
    const responseData = await response.json();

    expect(response.status).toBe(202);
    expect(responseData.job_id).toBe('job-123');
    expect(mockServiceClient.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: 'user-123',
        job_type: 'image',
        prompt: 'Test image prompt',
        options: expect.objectContaining({
          provider: 'flux',
          prompt: 'Test image prompt',
          width: 1024, // Normalized
          height: 1024, // Normalized
          output_format: 'png',
          prompt_upsampling: false,
          safety_tolerance: 2,
        }),
      })
    );
  });

  it('should strip base64 image data from payload', async () => {
    (isUnlimited as jest.Mock).mockReturnValue(false);

    const mockRequest = createMockRequest({
      feature: 'recipe_package',
      cost: 1,
      provider: 'flux',
      payload: {
        prompt: 'Test prompt',
        image: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==', // Base64 data
      },
    });

    const handler = (await import('../index.ts')).default;
    const response = await handler(mockRequest);

    expect(response.status).toBe(202);
    const insertCall = mockServiceClient.insert.mock.calls[0][0];
    expect(insertCall.options.image).toBeUndefined();
    expect(insertCall.options.prompt).toBe('Test prompt');
  });

  it('should reject invalid provider', async () => {
    const mockRequest = createMockRequest({
      feature: 'recipe_package',
      provider: 'invalid_provider',
      payload: {
        prompt: 'Test prompt',
      },
    });

    const handler = (await import('../index.ts')).default;
    const response = await handler(mockRequest);
    const responseData = await response.json();

    expect(response.status).toBe(400);
    expect(responseData.error).toBe('invalid_provider');
    expect(responseData.message).toContain('Provider must be one of');
    expect(mockServiceClient.insert).not.toHaveBeenCalled();
  });

  it('should accept default flux provider', async () => {
    (isUnlimited as jest.Mock).mockReturnValue(false);

    const mockRequest = createMockRequest({
      feature: 'recipe_package',
      // provider not specified, should default to 'flux'
      payload: {
        prompt: 'Test prompt',
      },
    });

    const handler = (await import('../index.ts')).default;
    const response = await handler(mockRequest);

    expect(response.status).toBe(202);
    const insertCall = mockServiceClient.insert.mock.calls[0][0];
    expect(insertCall.options.provider).toBe('flux');
  });

  it('should reject empty prompt after trimming', async () => {
    const mockRequest = createMockRequest({
      feature: 'recipe_package',
      payload: {
        prompt: '   ', // Only whitespace
      },
    });

    const handler = (await import('../index.ts')).default;
    const response = await handler(mockRequest);
    const responseData = await response.json();

    expect(response.status).toBe(400);
    expect(responseData.error).toBe('missing_or_invalid_payload');
    expect(responseData.message).toContain('cannot be empty');
    expect(mockServiceClient.insert).not.toHaveBeenCalled();
  });

  it('should trim prompt in normalization for defense in depth', async () => {
    (isUnlimited as jest.Mock).mockReturnValue(false);

    const mockRequest = createMockRequest({
      feature: 'recipe_package',
      payload: {
        prompt: '  Test prompt  ', // Has whitespace
      },
    });

    const handler = (await import('../index.ts')).default;
    const response = await handler(mockRequest);

    expect(response.status).toBe(202);
    const insertCall = mockServiceClient.insert.mock.calls[0][0];
    expect(insertCall.prompt).toBe('Test prompt'); // Trimmed
    expect(insertCall.options.prompt).toBe('Test prompt'); // Also trimmed in options
  });

  it('should enforce rate limits', async () => {
    // Mock rate limit exceeded
    mockRateLimitClient.single = jest.fn().mockResolvedValue({
      data: { scope: 'user:user-123:12345', count: 5 }, // At limit
      error: null,
    });

    const mockRequest = createMockRequest({
      feature: 'recipe_package',
      payload: {
        prompt: 'Test prompt',
      },
    });

    const handler = (await import('../index.ts')).default;
    const response = await handler(mockRequest);
    const responseData = await response.json();

    expect(response.status).toBe(429);
    expect(responseData.error).toBe('rate_limit_exceeded');
    expect(responseData.message).toContain('Too many requests');
    expect(mockServiceClient.insert).not.toHaveBeenCalled();
  });

  it('should validate subscription for premium features', async () => {
    (validateSubscriptionForFeature as jest.Mock).mockResolvedValue({
      valid: false,
    });

    const mockRequest = createMockRequest({
      feature: 'recipe_package', // Premium feature
      payload: {
        prompt: 'Test prompt',
      },
    });

    const handler = (await import('../index.ts')).default;
    const response = await handler(mockRequest);
    const responseData = await response.json();

    expect(response.status).toBe(402);
    expect(responseData.error).toBe('pro_subscription_required');
    expect(responseData.message).toContain('Pro subscription');
    expect(mockServiceClient.insert).not.toHaveBeenCalled();
  });

  it('should check quota for non-unlimited users', async () => {
    (isUnlimited as jest.Mock).mockReturnValue(false);
    mockSupabase.rpc = jest.fn().mockResolvedValue({
      data: [{ allowed: false, reason: 'quota_exhausted', tier: 'free' }],
      error: null,
    });

    const mockRequest = createMockRequest({
      feature: 'recipe_package',
      payload: {
        prompt: 'Test prompt',
      },
    });

    const handler = (await import('../index.ts')).default;
    const response = await handler(mockRequest);
    const responseData = await response.json();

    expect(response.status).toBe(402);
    expect(responseData.error).toBe('quota_exhausted');
    expect(responseData.message).toContain('Quota exhausted');
    expect(mockServiceClient.insert).not.toHaveBeenCalled();
    expect(structuredLog).toHaveBeenCalledWith(
      'generation_blocked_quota',
      expect.objectContaining({
        uid: 'hashed_user-123',
        feature: 'recipe_package',
        reason: 'quota_exhausted',
      })
    );
  });

  it('should skip quota check for unlimited users', async () => {
    (validateSubscriptionForFeature as jest.Mock).mockResolvedValue({
      valid: true,
      entitlement: { tier: 'pro' },
    });
    (isUnlimited as jest.Mock).mockReturnValue(true);

    const mockRequest = createMockRequest({
      feature: 'recipe_package',
      payload: {
        prompt: 'Test prompt',
      },
    });

    const handler = (await import('../index.ts')).default;
    const response = await handler(mockRequest);

    expect(response.status).toBe(202);
    expect(mockSupabase.rpc).not.toHaveBeenCalled(); // Quota check skipped
  });

  it('should handle quota check failures gracefully', async () => {
    (isUnlimited as jest.Mock).mockReturnValue(false);
    mockSupabase.rpc = jest.fn().mockResolvedValue({
      data: null,
      error: { message: 'Database error' },
    });

    const mockRequest = createMockRequest({
      feature: 'recipe_package',
      payload: {
        prompt: 'Test prompt',
      },
    });

    const handler = (await import('../index.ts')).default;
    const response = await handler(mockRequest);
    const responseData = await response.json();

    expect(response.status).toBe(500);
    expect(responseData.error).toBe('quota_verification_failed');
    expect(mockServiceClient.insert).not.toHaveBeenCalled();
  });

  it('should return standardized error format for all errors', async () => {
    const mockRequest = createMockRequest({
      feature: 'recipe_package',
      payload: {
        prompt: 'Test prompt',
      },
    });

    // Test unauthorized
    mockSupabase.auth.getUser = jest.fn().mockResolvedValue({
      data: { user: null },
      error: { message: 'Invalid token' },
    });

    const handler = (await import('../index.ts')).default;
    const response = await handler(mockRequest);
    const responseData = await response.json();

    expect(response.status).toBe(401);
    expect(responseData).toHaveProperty('error');
    expect(responseData).toHaveProperty('message');
    expect(typeof responseData.error).toBe('string');
  });

  it('should handle job insertion failures', async () => {
    (isUnlimited as jest.Mock).mockReturnValue(false);
    mockServiceClient.single = jest.fn().mockResolvedValue({
      data: null,
      error: { message: 'Insert failed' },
    });

    const mockRequest = createMockRequest({
      feature: 'recipe_package',
      payload: {
        prompt: 'Test prompt',
      },
    });

    const handler = (await import('../index.ts')).default;
    const response = await handler(mockRequest);
    const responseData = await response.json();

    expect(response.status).toBe(500);
    expect(responseData.error).toBe('job_enqueue_failed');
    expect(responseData.message).toContain('Failed to enqueue');
  });

  it('should log successful job enqueue', async () => {
    (isUnlimited as jest.Mock).mockReturnValue(false);

    const mockRequest = createMockRequest({
      feature: 'recipe_package',
      payload: {
        prompt: 'Test prompt',
      },
    });

    const handler = (await import('../index.ts')).default;
    const response = await handler(mockRequest);

    expect(response.status).toBe(202);
    expect(structuredLog).toHaveBeenCalledWith(
      'image_generation_job_enqueued',
      expect.objectContaining({
        uid: 'hashed_user-123',
        job_id: 'job-123',
        feature: 'recipe_package',
        provider: 'flux',
      })
    );
  });

  it('should reject non-POST requests', async () => {
    const mockRequest = new Request('http://localhost', {
      method: 'GET',
      headers: {
        'Authorization': 'Bearer test-token',
      },
    });

    const handler = (await import('../index.ts')).default;
    const response = await handler(mockRequest);
    const responseData = await response.json();

    expect(response.status).toBe(405);
    expect(responseData.error).toBe('method_not_allowed');
    expect(mockServiceClient.insert).not.toHaveBeenCalled();
  });

  it('should reject requests without authorization header', async () => {
    const mockRequest = new Request('http://localhost', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        payload: { prompt: 'Test' },
      }),
    });

    const handler = (await import('../index.ts')).default;
    const response = await handler(mockRequest);
    const responseData = await response.json();

    expect(response.status).toBe(401);
    expect(responseData.error).toBe('unauthorized');
    expect(mockServiceClient.insert).not.toHaveBeenCalled();
  });

  it('should handle different quota block reasons with appropriate status codes', async () => {
    (isUnlimited as jest.Mock).mockReturnValue(false);

    const testCases = [
      { reason: 'billing_delinquent', expectedStatus: 402 },
      { reason: 'user_banned', expectedStatus: 403 },
      { reason: 'rate_limited', expectedStatus: 429 },
      { reason: 'quota_exhausted', expectedStatus: 402 },
    ];

    for (const testCase of testCases) {
      mockSupabase.rpc = jest.fn().mockResolvedValue({
        data: [{ allowed: false, reason: testCase.reason, tier: 'free' }],
        error: null,
      });      const mockRequest = createMockRequest({
        feature: 'recipe_package',
        payload: { prompt: 'Test prompt' },
      });      const handler = (await import('../index.ts')).default;
      const response = await handler(mockRequest);
      const responseData = await response.json();      expect(response.status).toBe(testCase.expectedStatus);
      expect(responseData.error).toBe(testCase.reason);
    }
  });
});