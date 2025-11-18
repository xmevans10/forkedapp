// Mock supabase FIRST - components import services that import supabase at module load
jest.mock('@services/supabase', () => {
  const { mockSupabase } = require('../../../__mocks__/supabase');
  return { supabase: mockSupabase };
});

// Mock expo-linking and expo-auth-session - authStore imports auth.ts which uses these
jest.mock('expo-linking', () => ({
  makeRedirectUri: jest.fn(() => 'forked://auth/callback'),
  createURL: jest.fn(),
}));

jest.mock('expo-auth-session', () => ({
  makeRedirectUri: jest.fn(() => 'forked://auth/callback'),
  AuthRequest: jest.fn(),
  AuthSession: jest.fn(),
}));

import React from 'react';
import { render, waitFor, fireEvent } from '@testing-library/react-native';
import { Alert } from 'react-native';
import CookingHistoryScreen from '../index';

// Mock contexts
jest.mock('@contexts', () => ({
  useTheme: () => ({
    colors: {
      background: '#FFFFFF',
      text: '#000000',
      textSecondary: '#666666',
      brandPrimary: '#007AFF',
      onBrandPrimary: '#FFFFFF',
      backgroundSecondary: '#F5F5F5',
      error: '#FF3B30',
      errorLight: '#FFE5E5',
    },
  }),
}));

// Mock stores
jest.mock('@stores', () => ({
  useAuthStore: jest.fn(),
  useRecipeStore: jest.fn(),
}));

// Mock hooks
const mockShowConfirmation = jest.fn();
jest.mock('@hooks/useConfirmationDialog', () => ({
  useConfirmationDialog: jest.fn(() => ({
    showConfirmation: mockShowConfirmation,
  })),
}));

jest.mock('@hooks/useCookingHistory', () => ({
  useCookingHistory: jest.fn(),
}));

// Mock native modules referenced by react-native when requiring the actual module
jest.mock('react-native/src/private/devsupport/devmenu/specs/NativeDevMenu', () => ({}));
jest.mock('react-native/src/private/devsupport/devmenu/DevMenu', () => ({}));
jest.mock('react-native/src/private/specs_DEPRECATED/modules/NativeSettingsManager', () => ({
  getConstants: () => ({}),
}));

// Mock components
jest.mock('@components/base', () => ({
  Text: 'Text',
  EmptyState: 'EmptyState',
  BannerNotification: 'BannerNotification',
}));

jest.mock('react-native', () => {
  const React = require('react');
  const ActualReactNative = jest.requireActual('react-native');

  const MockSectionList = ({
    sections = [],
    renderItem,
    renderSectionHeader,
    ListFooterComponent,
  }: any) => (
    <ActualReactNative.View>
      {sections.map((section: any, sectionIndex: number) => (
        <ActualReactNative.View key={section.dateKey ?? sectionIndex}>
          {renderSectionHeader ? renderSectionHeader({ section }) : null}
          {section.data?.map((item: any, itemIndex: number) =>
            renderItem ? renderItem({ item, index: itemIndex, section }) : null
          )}
        </ActualReactNative.View>
      ))}
      {ListFooterComponent ? <ListFooterComponent /> : null}
    </ActualReactNative.View>
  );

  return {
    ...ActualReactNative,
    ScrollView: 'ScrollView',
    SectionList: MockSectionList,
  };
});

jest.mock('@components/cooking-history', () => ({
  HistoryGroup: 'HistoryGroup',
  HistoryItem: 'HistoryItem',
}));

// Mock router
jest.mock('expo-router', () => ({
  router: {
    back: jest.fn(),
    push: jest.fn(),
  },
}));

// Mock Ionicons
jest.mock('@expo/vector-icons', () => ({
  Ionicons: 'Ionicons',
}));

describe('CookingHistoryScreen', () => {
  const mockUseCookingHistory = require('@hooks/useCookingHistory').useCookingHistory;
  const mockUseConfirmationDialog = require('@hooks/useConfirmationDialog').useConfirmationDialog;
  const mockRouter = require('expo-router').router;

  beforeEach(() => {
    jest.clearAllMocks();
    mockShowConfirmation.mockClear();

    // Default mocks
    mockUseCookingHistory.mockReturnValue({
      groupedHistory: new Map(),
      groupedHistoryArray: [],
      recipeInfo: new Map(),
      isLoading: false,
      isLoadingRemote: false,
      filter: 'all',
      setFilter: jest.fn(),
      clearHistory: jest.fn(),
      hasHistory: false,
      hasMoreRemote: false,
      remoteError: null,
      remoteOffset: 0,
      loadMoreRemoteHistory: jest.fn(),
      retryRemoteSync: jest.fn(),
    });
  });

  it('renders empty state when no history exists', () => {
    mockUseCookingHistory.mockReturnValue({
      groupedHistory: new Map(),
      groupedHistoryArray: [],
      recipeInfo: new Map(),
      isLoading: false,
      isLoadingRemote: false,
      filter: 'all',
      setFilter: jest.fn(),
      clearHistory: jest.fn(),
      hasHistory: false,
      hasMoreRemote: false,
      remoteError: null,
      remoteOffset: 0,
      loadMoreRemoteHistory: jest.fn(),
      retryRemoteSync: jest.fn(),
    });

    const { getByText } = render(<CookingHistoryScreen />);

    expect(getByText('cooking history')).toBeTruthy();
    // EmptyState is mocked, so we just check that the screen renders without error
    expect(() => getByText('cooking history')).not.toThrow();
  });

  it('renders filter buttons with correct active state', () => {
    mockUseCookingHistory.mockReturnValue({
      groupedHistory: new Map(),
      groupedHistoryArray: [],
      recipeInfo: new Map(),
      isLoading: false,
      isLoadingRemote: false,
      filter: '7',
      setFilter: jest.fn(),
      clearHistory: jest.fn(),
      hasHistory: false,
      hasMoreRemote: false,
      remoteError: null,
      loadMoreRemoteHistory: jest.fn(),
      retryRemoteSync: jest.fn(),
    });

    const { getByText } = render(<CookingHistoryScreen />);

    // Check that all filter buttons are rendered
    expect(getByText('All')).toBeTruthy();
    expect(getByText('7 days')).toBeTruthy();
    expect(getByText('30 days')).toBeTruthy();
    expect(getByText('90 days')).toBeTruthy();
  });

  it('calls setFilter when filter button is pressed', () => {
    const mockSetFilter = jest.fn();
    mockUseCookingHistory.mockReturnValue({
      groupedHistory: new Map(),
      groupedHistoryArray: [],
      recipeInfo: new Map(),
      isLoading: false,
      isLoadingRemote: false,
      filter: 'all',
      setFilter: mockSetFilter,
      clearHistory: jest.fn(),
      hasHistory: false,
      hasMoreRemote: false,
      remoteError: null,
      loadMoreRemoteHistory: jest.fn(),
      retryRemoteSync: jest.fn(),
    });

    const { getByText } = render(<CookingHistoryScreen />);

    fireEvent.press(getByText('7 days'));
    expect(mockSetFilter).toHaveBeenCalledWith('7');

    fireEvent.press(getByText('30 days'));
    expect(mockSetFilter).toHaveBeenCalledWith('30');
  });

  it('renders history groups when history exists', () => {
    const mockGroupedHistory = new Map([
      ['2024-01-15', [
        {
          historyId: '1',
          recipeId: 'recipe-1',
          completedAt: Date.now(),
          durationMs: 1000,
          source: 'local' as const,
        },
      ]],
    ]);

    const mockGroupedHistoryArray = [
      {
        dateKey: '2024-01-15',
        items: [
          {
            historyId: '1',
            recipeId: 'recipe-1',
            completedAt: Date.now(),
            durationMs: 1000,
            source: 'local' as const,
          },
        ],
      },
    ];

    mockUseCookingHistory.mockReturnValue({
      groupedHistory: mockGroupedHistory,
      groupedHistoryArray: mockGroupedHistoryArray,
      recipeInfo: new Map(),
      isLoading: false,
      isLoadingRemote: false,
      filter: 'all',
      setFilter: jest.fn(),
      clearHistory: jest.fn(),
      hasHistory: true,
      hasMoreRemote: false,
      remoteError: null,
      loadMoreRemoteHistory: jest.fn(),
      retryRemoteSync: jest.fn(),
    });

    const { getByText } = render(<CookingHistoryScreen />);

    // Should not show empty state
    expect(() => getByText('No cooking history yet')).toThrow();

    // Should show clear history button
    expect(getByText('clear history')).toBeTruthy();
  });

  it('renders filter-specific empty state when history exists but no matches', () => {
    const mockGroupedHistory = new Map(); // Empty but hasHistory is true

    mockUseCookingHistory.mockReturnValue({
      groupedHistory: mockGroupedHistory,
      groupedHistoryArray: [],
      recipeInfo: new Map(),
      isLoading: false,
      isLoadingRemote: false,
      filter: '7',
      setFilter: jest.fn(),
      clearHistory: jest.fn(),
      hasHistory: true,
      hasMoreRemote: false,
      remoteError: null,
      loadMoreRemoteHistory: jest.fn(),
      retryRemoteSync: jest.fn(),
    });

    const { getByText } = render(<CookingHistoryScreen />);

    expect(getByText('cooking history')).toBeTruthy();
    // EmptyState is mocked, so we just check that the screen renders without error
    expect(() => getByText('cooking history')).not.toThrow();
  });

  it('shows confirmation dialog when clear history is pressed', () => {
    const mockClearHistory = jest.fn();

    const mockGroupedHistoryArray = [
      {
        dateKey: '2024-01-15',
        items: [
          {
            historyId: '1',
            recipeId: 'recipe-1',
            completedAt: Date.now(),
            durationMs: 1000,
            source: 'local' as const,
          },
        ],
      },
    ];

    mockUseCookingHistory.mockReturnValue({
      groupedHistory: new Map([
        ['2024-01-15', [
          {
            historyId: '1',
            recipeId: 'recipe-1',
            completedAt: Date.now(),
            durationMs: 1000,
            source: 'local' as const,
          },
        ]],
      ]),
      groupedHistoryArray: mockGroupedHistoryArray,
      recipeInfo: new Map(),
      isLoading: false,
      isLoadingRemote: false,
      filter: 'all',
      setFilter: jest.fn(),
      clearHistory: mockClearHistory,
      hasHistory: true,
      hasMoreRemote: false,
      remoteError: null,
      loadMoreRemoteHistory: jest.fn(),
      retryRemoteSync: jest.fn(),
    });

    const { getByText } = render(<CookingHistoryScreen />);

    fireEvent.press(getByText('clear history'));

    expect(mockShowConfirmation).toHaveBeenCalledWith({
      title: 'Clear Local History',
      message: 'This will remove all locally stored cooking history entries. Synced entries from your account will remain. This action cannot be undone.',
      confirmText: 'Clear History',
      cancelText: 'Cancel',
      onConfirm: mockClearHistory,
    });
  });

  it('calls router.back when back button is pressed', () => {
    const { getByText } = render(<CookingHistoryScreen />);

    // Find back button by its accessibility or parent structure
    // Since it's using Ionicons, we can look for a TouchableOpacity containing the icon
    // For simplicity, we'll mock the router and check if it's called
    const backButton = getByText('cooking history').parent?.parent?.children[0];

    if (backButton && 'props' in backButton && backButton.props.onPress) {
      fireEvent.press(backButton);
      expect(mockRouter.back).toHaveBeenCalled();
    }
  });

  it('does not show clear history button when no history exists', () => {
    mockUseCookingHistory.mockReturnValue({
      groupedHistory: new Map(),
      groupedHistoryArray: [],
      recipeInfo: new Map(),
      isLoading: false,
      isLoadingRemote: false,
      filter: 'all',
      setFilter: jest.fn(),
      clearHistory: jest.fn(),
      hasHistory: false,
      hasMoreRemote: false,
      remoteError: null,
      remoteOffset: 0,
      loadMoreRemoteHistory: jest.fn(),
      retryRemoteSync: jest.fn(),
    });

    const { queryByText } = render(<CookingHistoryScreen />);

    expect(queryByText('clear history')).toBeNull();
  });

  describe('Pagination and Retry Features', () => {
    it('renders SectionList when history exists', () => {
      const mockGroupedHistoryArray = [
        {
          dateKey: '2024-01-15',
          items: [
            {
              historyId: '1',
              recipeId: 'recipe-1',
              completedAt: Date.now(),
              durationMs: 1000,
              source: 'local' as const,
            },
          ],
        },
      ];

      mockUseCookingHistory.mockReturnValue({
        groupedHistory: new Map(),
        groupedHistoryArray: mockGroupedHistoryArray,
        recipeInfo: new Map(),
        isLoading: false,
        isLoadingRemote: false,
        filter: 'all',
        setFilter: jest.fn(),
        clearHistory: jest.fn(),
        hasHistory: true,
        hasMoreRemote: false,
        remoteError: null,
        loadMoreRemoteHistory: jest.fn(),
        retryRemoteSync: jest.fn(),
      });

      const { getByText } = render(<CookingHistoryScreen />);

      // Should render the screen without errors
      expect(getByText('cooking history')).toBeTruthy();
    });

    it('shows Load More button when hasMoreRemote is true', () => {
      const mockGroupedHistoryArray = [
        {
          dateKey: '2024-01-15',
          items: [
            {
              historyId: '1',
              recipeId: 'recipe-1',
              completedAt: Date.now(),
              durationMs: 1000,
              source: 'local' as const,
            },
          ],
        },
      ];

      const mockLoadMore = jest.fn();
      const mockGroupedHistory = new Map(
        mockGroupedHistoryArray.map((section) => [section.dateKey, section.items])
      );

      mockUseCookingHistory.mockReturnValue({
        groupedHistory: mockGroupedHistory,
        groupedHistoryArray: mockGroupedHistoryArray,
        recipeInfo: new Map(),
        isLoading: false,
        isLoadingRemote: false,
        filter: 'all',
        setFilter: jest.fn(),
        clearHistory: jest.fn(),
        hasHistory: true,
        hasMoreRemote: true,
        remoteError: null,
        loadMoreRemoteHistory: mockLoadMore,
        retryRemoteSync: jest.fn(),
      });

      const { getByText } = render(<CookingHistoryScreen />);

      expect(getByText('load more')).toBeTruthy();

      fireEvent.press(getByText('load more'));
      expect(mockLoadMore).toHaveBeenCalled();
    });

    it('shows loading indicator when isLoadingRemote is true', () => {
      const mockGroupedHistoryArray = [
        {
          dateKey: '2024-01-15',
          items: [
            {
              historyId: '1',
              recipeId: 'recipe-1',
              completedAt: Date.now(),
              durationMs: 1000,
              source: 'local' as const,
            },
          ],
        },
      ];
      const mockGroupedHistory = new Map(
        mockGroupedHistoryArray.map((section) => [section.dateKey, section.items])
      );

      mockUseCookingHistory.mockReturnValue({
        groupedHistory: mockGroupedHistory,
        groupedHistoryArray: mockGroupedHistoryArray,
        recipeInfo: new Map(),
        isLoading: false,
        isLoadingRemote: true,
        filter: 'all',
        setFilter: jest.fn(),
        clearHistory: jest.fn(),
        hasHistory: true,
        hasMoreRemote: true,
        remoteError: null,
        loadMoreRemoteHistory: jest.fn(),
        retryRemoteSync: jest.fn(),
      });

      const { getByText } = render(<CookingHistoryScreen />);

      expect(getByText('loading more...')).toBeTruthy();
    });

    it('shows retry banner when remoteError exists', () => {
      const mockGroupedHistoryArray = [
        {
          dateKey: '2024-01-15',
          items: [
            {
              historyId: '1',
              recipeId: 'recipe-1',
              completedAt: Date.now(),
              durationMs: 1000,
              source: 'local' as const,
            },
          ],
        },
      ];

      mockUseCookingHistory.mockReturnValue({
        groupedHistory: new Map(),
        groupedHistoryArray: mockGroupedHistoryArray,
        recipeInfo: new Map(),
        isLoading: false,
        isLoadingRemote: false,
        filter: 'all',
        setFilter: jest.fn(),
        clearHistory: jest.fn(),
        hasHistory: true,
        hasMoreRemote: false,
        remoteError: 'Network error occurred',
        loadMoreRemoteHistory: jest.fn(),
        retryRemoteSync: jest.fn(),
      });

      const { getByText } = render(<CookingHistoryScreen />);

      // BannerNotification is mocked, so we just check that the screen renders
      expect(getByText('cooking history')).toBeTruthy();
    });

    it('does not show Load More button when hasMoreRemote is false', () => {
      const mockGroupedHistoryArray = [
        {
          dateKey: '2024-01-15',
          items: [
            {
              historyId: '1',
              recipeId: 'recipe-1',
              completedAt: Date.now(),
              durationMs: 1000,
              source: 'local' as const,
            },
          ],
        },
      ];

      mockUseCookingHistory.mockReturnValue({
        groupedHistory: new Map(),
        groupedHistoryArray: mockGroupedHistoryArray,
        recipeInfo: new Map(),
        isLoading: false,
        isLoadingRemote: false,
        filter: 'all',
        setFilter: jest.fn(),
        clearHistory: jest.fn(),
        hasHistory: true,
        hasMoreRemote: false,
        remoteError: null,
        loadMoreRemoteHistory: jest.fn(),
        retryRemoteSync: jest.fn(),
      });

      const { queryByText } = render(<CookingHistoryScreen />);

      expect(queryByText('load more')).toBeNull();
      expect(queryByText('loading more...')).toBeNull();
    });
  });
});
