/**
 * Tests for image job processing in worker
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

// Mock fetch for Flux API calls
global.fetch = jest.fn();

const { createClient } = require('jsr:@supabase/supabase-js@2');
const setDenoGlobal = () => {
  (globalThis as any).Deno = {
    env: {
      get: jest.fn(() => 'test'),
    },
    serve: jest.fn(),
  };
};

describe('process-generation-jobs Image Jobs', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setDenoGlobal();
    global.fetch = jest.fn();
  });

  it('should process image job successfully', async () => {
    // Mock Supabase client
    const mockSupabase = {
      rpc: jest.fn().mockResolvedValue([{ allowed: true }]), // Pre-check
      storage: {
        from: jest.fn().mockReturnThis(),
        upload: jest.fn().mockResolvedValue({ error: null }),
        getPublicUrl: jest.fn().mockReturnValue({ data: { publicUrl: 'https://example.com/image.jpg' } }),
      },
      from: jest.fn().mockReturnThis(),
      update: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
    };

    (createClient as jest.Mock).mockReturnValue(mockSupabase);

    // Mock Flux API responses
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ polling_url: 'https://flux.example.com/poll/123' }),
      }) // Initial Flux call
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        blob: () => Promise.resolve(new Blob(['image data'], { type: 'image/jpeg' })),
      }); // Image download

    // Import the worker function
    const { processImageJob } = require('../index.ts');

    const mockJob = {
      id: 'job-123',
      user_id: 'user-123',
      prompt: 'Test image prompt',
      options: {
        provider: 'flux',
        width: 1024,
        height: 1024,
      },
      metadata: {
        feature: 'image_generate',
        cost: 1,
      },
    };

    const poller = jest.fn().mockResolvedValue({
      success: true,
      imageUrl: 'https://flux.example.com/generated.jpg',
    });

    const result = await processImageJob(mockSupabase, mockJob, poller);

    expect(result.success).toBe(true);
    expect(result.result).toEqual({
      imageUrl: 'https://example.com/image.jpg',
      publicUrl: 'https://example.com/image.jpg',
    });

    // Verify quota consumption was called
    expect(mockSupabase.rpc).toHaveBeenCalledWith('check_and_consume_usage', {
      p_user_id: 'user-123',
      p_feature: 'image_generate',
      p_cost: 1,
      p_return_extended: false,
    });

    // Verify storage upload was called
    expect(mockSupabase.storage.from).toHaveBeenCalledWith('images');
  });

  it('should handle polling timeout', async () => {
    // Mock Supabase client
    const mockSupabase = {
      rpc: jest.fn().mockResolvedValue([{ allowed: true }]),
    };

    (createClient as jest.Mock).mockReturnValue(mockSupabase);

    // Mock Flux API responses - always return processing
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ polling_url: 'https://flux.example.com/poll/123' }),
      }) // Initial Flux call
      .mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ status: 'Processing' }),
      }); // Always processing

    const { processImageJob } = require('../index.ts');

    const mockJob = {
      id: 'job-123',
      user_id: 'user-123',
      prompt: 'Test image prompt',
      options: { provider: 'flux' },
      metadata: { feature: 'image_generate', cost: 1 },
    };

    const poller = jest.fn().mockResolvedValue({
      success: false,
      error: 'Image generation timed out',
    });

    const result = await processImageJob(mockSupabase, mockJob, poller);

    expect(result.success).toBe(false);
    expect(result.error).toContain('timed out');
    expect(result.shouldRetry).toBe(true);
  });
});


