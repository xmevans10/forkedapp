/**
 * Tests for shared job queue utilities
 */

import { pollJobStatus, enqueueJob } from '../jobs';
import { supabase } from '../supabase';

// Mock supabase
jest.mock('../supabase', () => ({
  supabase: {
    functions: {
      invoke: jest.fn(),
    },
  },
}));

describe('Job Queue Utilities', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('pollJobStatus', () => {
    it('should return result when job completes successfully', async () => {
      const mockJobResult = { text: 'Generated text' };
      const mockJobResponse = {
        job_id: 'job-123',
        status: 'completed',
        result: mockJobResult,
      };

      (supabase.functions.invoke as jest.Mock).mockResolvedValue({
        data: mockJobResponse,
        error: null,
      });

      const result = await pollJobStatus('job-123', 1000, 100);

      expect(result).toEqual(mockJobResult);
      expect(supabase.functions.invoke).toHaveBeenCalledWith('get-generation-job-status', {
        body: { job_id: 'job-123' },
      });
    });

    it('should throw error when job fails', async () => {
      const mockJobResponse = {
        job_id: 'job-123',
        status: 'failed',
        error: 'Generation failed',
      };

      (supabase.functions.invoke as jest.Mock).mockResolvedValue({
        data: mockJobResponse,
        error: null,
      });

      await expect(pollJobStatus('job-123', 1000, 100)).rejects.toThrow('Generation failed');
    });

    it('should timeout when job takes too long', async () => {
      const mockJobResponse = {
        job_id: 'job-123',
        status: 'processing',
      };

      (supabase.functions.invoke as jest.Mock).mockResolvedValue({
        data: mockJobResponse,
        error: null,
      });

      await expect(pollJobStatus('job-123', 500, 100)).rejects.toThrow('Job is taking longer than expected');
    });
  });

  describe('enqueueJob', () => {
    it('should enqueue a job successfully', async () => {
      const mockResponse = {
        data: { job_id: 'job-123' },
        error: null,
      };

      (supabase.functions.invoke as jest.Mock).mockResolvedValue(mockResponse);

      const jobId = await enqueueJob('text', 'Test prompt', {}, 'recipe_package', 1);

      expect(jobId).toBe('job-123');
      expect(supabase.functions.invoke).toHaveBeenCalledWith('enqueue-generation-job', {
        body: {
          job_type: 'text',
          prompt: 'Test prompt',
          options: {},
          feature: 'recipe_package',
          cost: 1,
        },
      });
    });

    it('should throw structured error for quota exceeded', async () => {
      const mockError = {
        message: 'Edge Function returned a non-2xx status code',
        context: {
          response: {
            status: 429,
            data: {
              error: 'quota_exceeded',
              message: 'Daily recipe limit reached. Upgrade to Pro for unlimited access.',
              context: {
                tier: 'free',
                recipes_remaining: 0,
              },
            },
          },
        },
      };

      (supabase.functions.invoke as jest.Mock).mockResolvedValue({
        data: null,
        error: mockError,
      });

      await expect(enqueueJob('image', 'Test prompt')).rejects.toThrow();
      
      try {
        await enqueueJob('image', 'Test prompt');
      } catch (error: any) {
        expect(error.code).toBe('quota-exceeded');
        expect(error.status).toBe(429);
        expect(error.message).toContain('Daily recipe limit reached');
      }
    });

    it('should throw structured error for rate limiting', async () => {
      const mockError = {
        message: 'Edge Function returned a non-2xx status code',
        context: {
          response: {
            status: 429,
            data: {
              error: 'rate_limited',
              message: 'Too many requests. Please wait a moment and try again.',
            },
          },
        },
      };

      (supabase.functions.invoke as jest.Mock).mockResolvedValue({
        data: null,
        error: mockError,
      });

      await expect(enqueueJob('image', 'Test prompt')).rejects.toThrow();
      
      try {
        await enqueueJob('image', 'Test prompt');
      } catch (error: any) {
        expect(error.code).toBe('rate-limited');
        expect(error.status).toBe(429);
        expect(error.message).toContain('Too many requests');
      }
    });

    it('should throw structured error for billing delinquent', async () => {
      const mockError = {
        message: 'Edge Function returned a non-2xx status code',
        context: {
          response: {
            status: 402,
            data: {
              error: 'billing_delinquent',
              message: 'Your account has a billing issue. Please update your payment method.',
            },
          },
        },
      };

      (supabase.functions.invoke as jest.Mock).mockResolvedValue({
        data: null,
        error: mockError,
      });

      await expect(enqueueJob('image', 'Test prompt')).rejects.toThrow();
      
      try {
        await enqueueJob('image', 'Test prompt');
      } catch (error: any) {
        expect(error.code).toBe('billing-delinquent');
        expect(error.status).toBe(402);
        expect(error.message).toContain('billing issue');
      }
    });

    it('should handle error without structured response body', async () => {
      const mockError = {
        message: 'Network error',
        status: 500,
      };

      (supabase.functions.invoke as jest.Mock).mockResolvedValue({
        data: null,
        error: mockError,
      });

      await expect(enqueueJob('image', 'Test prompt')).rejects.toThrow();
      
      try {
        await enqueueJob('image', 'Test prompt');
      } catch (error: any) {
        expect(error).toBeDefined();
        // Error should be mapped to RecipeGenerationError with appropriate category
        expect(error.code).toBeDefined();
        expect(error.status).toBe(500);
        // Message may be transformed by error mapping, so just check it exists
        expect(error.message).toBeDefined();
      }
    });

    it('should throw error when job_id is missing in response', async () => {
      const mockResponse = {
        data: {},
        error: null,
      };

      (supabase.functions.invoke as jest.Mock).mockResolvedValue(mockResponse);

      await expect(enqueueJob('text', 'Test prompt')).rejects.toThrow('no job ID returned');
    });
  });
});





