/**
 * Comments service tests
 * Tests comment CRUD operations including create, update, delete, and like operations
 */

import { updateComment } from '../comments';
import { supabase } from '../supabase';

// Mock Supabase
jest.mock('../supabase', () => ({
  supabase: {
    auth: {
      getUser: jest.fn(),
    },
    from: jest.fn(),
  },
}));

const mockSupabase = supabase as jest.Mocked<typeof supabase>;

describe('updateComment', () => {
  const mockUserId = 'user-123';
  const mockCommentId = 'comment-456';
  const validCommentText = 'This is a valid comment text';

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Authentication', () => {
    it('should fail if user is not authenticated', async () => {
      mockSupabase.auth.getUser.mockResolvedValueOnce({
        data: { user: null },
        error: null,
      });

      const result = await updateComment(mockCommentId, validCommentText);

      expect(result.success).toBe(false);
      expect(result.error.message).toBe('User not authenticated');
      expect(mockSupabase.from).not.toHaveBeenCalled();
    });

    it('should fail if auth.getUser returns an error', async () => {
      mockSupabase.auth.getUser.mockResolvedValueOnce({
        data: { user: null },
        error: { message: 'Auth error' },
      });

      const result = await updateComment(mockCommentId, validCommentText);

      expect(result.success).toBe(false);
      expect(result.error.message).toBe('User not authenticated');
      expect(mockSupabase.from).not.toHaveBeenCalled();
    });
  });

  describe('Validation', () => {
    beforeEach(() => {
      mockSupabase.auth.getUser.mockResolvedValueOnce({
        data: { user: { id: mockUserId } },
        error: null,
      });
    });

    it('should fail if comment text is empty', async () => {
      const result = await updateComment(mockCommentId, '');

      expect(result.success).toBe(false);
      expect(result.error.message).toBe('Comment must be between 1 and 500 characters');
      expect(mockSupabase.from).not.toHaveBeenCalled();
    });

    it('should fail if comment text is only whitespace', async () => {
      const result = await updateComment(mockCommentId, '   ');

      expect(result.success).toBe(false);
      expect(result.error.message).toBe('Comment must be between 1 and 500 characters');
      expect(mockSupabase.from).not.toHaveBeenCalled();
    });

    it('should fail if comment text exceeds 500 characters', async () => {
      const longText = 'a'.repeat(501);
      const result = await updateComment(mockCommentId, longText);

      expect(result.success).toBe(false);
      expect(result.error.message).toBe('Comment must be between 1 and 500 characters');
      expect(mockSupabase.from).not.toHaveBeenCalled();
    });
  });

  describe('Successful Update', () => {
    beforeEach(() => {
      mockSupabase.auth.getUser.mockResolvedValueOnce({
        data: { user: { id: mockUserId } },
        error: null,
      });
    });

    it('should successfully update a comment with valid input', async () => {
      // Mock the chained calls
      const mockUpdate = jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          eq: jest.fn().mockResolvedValue({ error: null }),
        }),
      });

      mockSupabase.from.mockReturnValue({
        update: mockUpdate,
      });

      const result = await updateComment(mockCommentId, validCommentText);

      expect(result.success).toBe(true);
      expect(result.error).toBe(null);
      expect(mockSupabase.from).toHaveBeenCalledWith('comments');
      expect(mockUpdate).toHaveBeenCalledWith({
        comment_text: validCommentText,
        updated_at: expect.any(String),
      });
    });

    it('should trim whitespace from comment text', async () => {
      const textWithWhitespace = '  Some comment text  ';
      const mockUpdate = jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          eq: jest.fn().mockResolvedValue({ error: null }),
        }),
      });

      mockSupabase.from.mockReturnValue({
        update: mockUpdate,
      });

      const result = await updateComment(mockCommentId, textWithWhitespace);

      expect(result.success).toBe(true);
      expect(mockUpdate).toHaveBeenCalledWith({
        comment_text: 'Some comment text',
        updated_at: expect.any(String),
      });
    });
  });

  describe('Error Handling', () => {
    beforeEach(() => {
      mockSupabase.auth.getUser.mockResolvedValueOnce({
        data: { user: { id: mockUserId } },
        error: null,
      });
    });

    it('should handle Supabase update errors', async () => {
      const supabaseError = { message: 'Database error', code: '23505' };
      const mockUpdate = jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          eq: jest.fn().mockResolvedValue({ error: supabaseError }),
        }),
      });

      mockSupabase.from.mockReturnValue({
        update: mockUpdate,
      });

      const result = await updateComment(mockCommentId, validCommentText);

      expect(result.success).toBe(false);
      expect(result.error).toBe(supabaseError);
    });

    it('should handle network or other errors', async () => {
      mockSupabase.from.mockImplementationOnce(() => {
        throw new Error('Network error');
      });

      const result = await updateComment(mockCommentId, validCommentText);

      expect(result.success).toBe(false);
      expect(result.error).toBeInstanceOf(Error);
      expect((result.error as Error).message).toBe('Network error');
    });
  });
});
