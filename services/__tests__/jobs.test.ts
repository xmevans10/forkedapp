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
          timezone_offset_minutes: expect.any(Number),
        },
      });
    });
  });
});


