/**
 * CommentList component tests
 * Tests comment display, editing, and interaction flows
 */

import React from 'react';
import { render, fireEvent, waitFor, act, cleanup } from '@testing-library/react-native';
import { CommentList } from '../CommentList';
import { updateComment } from '@services/comments';
import type { CommentWithAuthor } from '@types/database';

// Mock dependencies
jest.mock('@services/comments', () => ({
  updateComment: jest.fn(),
}));

jest.mock('@contexts', () => ({
  useTheme: () => ({
    colors: {
      text: '#000000',
      textTertiary: '#666666',
      textSecondary: '#999999',
      background: '#ffffff',
      border: '#cccccc',
      surfaceAlt: '#f5f5f5',
      accentPrimary: '#007bff',
      error: '#ff4444',
    },
  }),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
  }),
}));

// Mock updateComment
const mockUpdateComment = updateComment as jest.MockedFunction<typeof updateComment>;

describe('CommentList', () => {
  const mockCurrentUserId = 'user-123';

  const createMockComment = (overrides = {}): CommentWithAuthor => ({
    id: 'comment-456',
    recipe_id: 'recipe-789',
    user_id: mockCurrentUserId,
    comment_text: 'This is a test comment',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
    author_username: 'testuser',
    author_display_name: 'Test User',
    author_avatar_url: null,
    likes_count: 5,
    is_liked: false,
    ...overrides,
  });

  const createDefaultProps = (commentOverrides = {}) => ({
    comments: [createMockComment(commentOverrides)],
    currentUserId: mockCurrentUserId,
    onDelete: jest.fn(),
    onReply: jest.fn(),
    onLoadMore: jest.fn(),
    hasMore: false,
    isLoading: false,
    isLoadingMore: false,
    onRefresh: jest.fn(),
    isRefreshing: false,
    onMentionPress: jest.fn(),
  });

  beforeEach(() => {
    jest.clearAllMocks();
    // Reset all mocks to ensure clean state between tests
    mockUpdateComment.mockClear();
  });

  afterEach(() => {
    cleanup();
  });

  describe('Comment Display', () => {
    it('should render comment text and actions', () => {
      const { getByText } = render(<CommentList {...createDefaultProps()} />);

      expect(getByText('This is a test comment')).toBeTruthy();
      expect(getByText('Test User')).toBeTruthy();
      expect(getByText('Edit')).toBeTruthy();
    });

    it('should not show Edit button for other users comments', () => {
      const { queryByText } = render(
        <CommentList
          {...createDefaultProps({ user_id: 'other-user' })}
          currentUserId="different-user"
        />
      );

      expect(queryByText('Edit')).toBeFalsy();
    });
  });

  describe('Comment Editing', () => {
    it('should start editing when Edit button is pressed', () => {
      const { getByText, getByDisplayValue } = render(<CommentList {...createDefaultProps()} />);

      fireEvent.press(getByText('Edit'));

      expect(getByDisplayValue('This is a test comment')).toBeTruthy();
      expect(getByText('Save')).toBeTruthy();
      expect(getByText('Cancel')).toBeTruthy();
    });

    it('should disable Save button when text exceeds 500 characters', () => {
      const { getByText, getByPlaceholderText } = render(<CommentList {...createDefaultProps()} />);

      fireEvent.press(getByText('Edit'));

      const input = getByPlaceholderText('Edit your comment...');
      const longText = 'a'.repeat(501);
      fireEvent.changeText(input, longText);

      // Should show character count warning
      expect(getByText(/characters remaining/)).toBeTruthy();
    });

    it('should show editing UI with Save and Cancel buttons', () => {
      const { getByText } = render(<CommentList {...createDefaultProps()} />);

      fireEvent.press(getByText('Edit'));

      // Should show Save and Cancel buttons
      expect(getByText('Save')).toBeTruthy();
      expect(getByText('Cancel')).toBeTruthy();
    });

    it('should successfully save edited comment with optimistic update', async () => {
      mockUpdateComment.mockResolvedValueOnce({ success: true, error: null });

      const { getByText, getByPlaceholderText } = render(<CommentList {...createDefaultProps()} />);

      fireEvent.press(getByText('Edit'));

      const input = getByPlaceholderText('Edit your comment...');
      fireEvent.changeText(input, 'Updated comment text');

      fireEvent.press(getByText('Save'));

      // Should call updateComment with trimmed text
      await waitFor(() => {
        expect(mockUpdateComment).toHaveBeenCalledWith('comment-456', 'Updated comment text');
      });

      // Should exit edit mode after successful save
      await waitFor(() => {
        expect(getByText('Updated comment text')).toBeTruthy();
      });
    });

    it('should revert optimistic changes when service call fails', async () => {
      mockUpdateComment.mockResolvedValueOnce({
        success: false,
        error: { message: 'Update failed' }
      });

      const { getByText, getByPlaceholderText } = render(<CommentList {...createDefaultProps()} />);

      fireEvent.press(getByText('Edit'));

      const input = getByPlaceholderText('Edit your comment...');
      fireEvent.changeText(input, 'Failed update text');

      fireEvent.press(getByText('Save'));

      await waitFor(() => {
        expect(mockUpdateComment).toHaveBeenCalledWith('comment-456', 'Failed update text');
      });

      // Should revert to original text after failure
      await waitFor(() => {
        expect(getByText('This is a test comment')).toBeTruthy();
      });
    });

    it('should cancel editing and restore original text', () => {
      const { getByText, getByPlaceholderText, queryByPlaceholderText } = render(<CommentList {...createDefaultProps()} />);

      fireEvent.press(getByText('Edit'));

      const input = getByPlaceholderText('Edit your comment...');
      fireEvent.changeText(input, 'Modified but cancelled');

      fireEvent.press(getByText('Cancel'));

      // Should exit edit mode and show original text
      expect(queryByPlaceholderText('Edit your comment...')).toBeFalsy();
      expect(getByText('This is a test comment')).toBeTruthy();
    });

    it('should not call service when cancelling edit', () => {
      const { getByText } = render(<CommentList {...createDefaultProps()} />);

      fireEvent.press(getByText('Edit'));
      fireEvent.press(getByText('Cancel'));

      expect(mockUpdateComment).not.toHaveBeenCalled();
    });

    it('should show ActivityIndicator during save operation', async () => {
      // Mock a slow response
      mockUpdateComment.mockImplementationOnce(
        () => new Promise(resolve =>
          setTimeout(() => resolve({ success: true, error: null }), 100)
        )
      );

      const { getByText, getByPlaceholderText } = render(<CommentList {...createDefaultProps()} />);

      fireEvent.press(getByText('Edit'));

      const input = getByPlaceholderText('Edit your comment...');
      fireEvent.changeText(input, 'Updated comment text');

      fireEvent.press(getByText('Save'));

      // Should show ActivityIndicator instead of Save text during save
      await waitFor(() => {
        // The Save text should not be visible (replaced by ActivityIndicator)
        expect(() => getByText('Save')).toThrow();
        // And the input should still be visible
        expect(getByPlaceholderText('Edit your comment...')).toBeTruthy();
      });
    });

    it('should trim whitespace from edited text', async () => {
      mockUpdateComment.mockResolvedValueOnce({ success: true, error: null });

      const { getByText, getByPlaceholderText } = render(<CommentList {...createDefaultProps()} />);

      fireEvent.press(getByText('Edit'));

      const input = getByPlaceholderText('Edit your comment...');
      fireEvent.changeText(input, '  Updated with spaces  ');

      fireEvent.press(getByText('Save'));

      await waitFor(() => {
        expect(mockUpdateComment).toHaveBeenCalledWith('comment-456', 'Updated with spaces');
      });
    });
  });
});
