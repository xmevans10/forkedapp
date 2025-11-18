/**
 * Tests for CookingStatsCard component
 */

// Mock all the dependencies that CookingStatsCard imports
jest.mock('@utils/formatting', () => ({
  formatTimeAgo: jest.fn(),
}));

jest.mock('@contexts', () => ({
  useTheme: () => ({
    colors: {
      background: '#FFFFFF',
      text: '#000000',
      textSecondary: '#666666',
      accentPrimary: '#007AFF',
      brandPrimaryDark: '#0066CC',
      border: '#E0E0E0',
      backgroundSecondary: '#F5F5F5',
    },
  }),
}));

import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { CookingStatsCard } from '../CookingStatsCard';
import { formatTimeAgo } from '@utils/formatting';

const mockFormatTimeAgo = formatTimeAgo as jest.MockedFunction<typeof formatTimeAgo>;

describe('CookingStatsCard', () => {
  const defaultProps = {
    totalCookedRecipes: 5,
    currentStreak: 3,
    lastCookedAt: Date.now() - 86400000, // 1 day ago
    onViewHistory: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockFormatTimeAgo.mockReturnValue('1d ago');
  });

  it('renders all cooking stats correctly', () => {
    const { getByText } = render(<CookingStatsCard {...defaultProps} />);

    expect(getByText('5')).toBeTruthy();
    expect(getByText('Total Recipes')).toBeTruthy();
    expect(getByText('3')).toBeTruthy();
    expect(getByText('Day Streak')).toBeTruthy();
    expect(getByText('1d ago')).toBeTruthy();
    expect(getByText('Last Cooked')).toBeTruthy();
  });

  it('displays "Cooking Activity" header with icon', () => {
    const { getByText } = render(<CookingStatsCard {...defaultProps} />);

    expect(getByText('Cooking Activity')).toBeTruthy();
  });

  it('displays "View History" button', () => {
    const { getByText } = render(<CookingStatsCard {...defaultProps} />);

    expect(getByText('View History')).toBeTruthy();
  });

  it('calls onViewHistory when View History button is pressed', () => {
    const { getByText } = render(<CookingStatsCard {...defaultProps} />);

    const viewHistoryButton = getByText('View History');
    fireEvent.press(viewHistoryButton);

    expect(defaultProps.onViewHistory).toHaveBeenCalledTimes(1);
  });

  it('formats lastCookedAt using formatTimeAgo utility', () => {
    const timestamp = Date.now() - 3600000; // 1 hour ago
    mockFormatTimeAgo.mockReturnValue('1h ago');

    const { getByText } = render(
      <CookingStatsCard {...defaultProps} lastCookedAt={timestamp} />
    );

    expect(mockFormatTimeAgo).toHaveBeenCalledWith(timestamp);
    expect(getByText('1h ago')).toBeTruthy();
  });

  it('displays "Never" when lastCookedAt is null', () => {
    const { getByText } = render(
      <CookingStatsCard {...defaultProps} lastCookedAt={null} />
    );

    expect(getByText('Never')).toBeTruthy();
  });

  it('handles zero values correctly', () => {
    const { getByText, getAllByText } = render(
      <CookingStatsCard
        totalCookedRecipes={0}
        currentStreak={0}
        lastCookedAt={null}
        onViewHistory={jest.fn()}
      />
    );

    // Should have two "0" texts (one for recipes, one for streak)
    const zeroElements = getAllByText('0');
    expect(zeroElements).toHaveLength(2);
    expect(getByText('Total Recipes')).toBeTruthy();
    expect(getByText('Day Streak')).toBeTruthy();
    expect(getByText('Never')).toBeTruthy();
  });

  it('handles large numbers correctly', () => {
    const { getByText } = render(
      <CookingStatsCard
        totalCookedRecipes={999}
        currentStreak={365}
        lastCookedAt={Date.now()}
        onViewHistory={jest.fn()}
      />
    );

    expect(getByText('999')).toBeTruthy();
    expect(getByText('365')).toBeTruthy();
  });

  it('has proper accessibility labels', () => {
    const { getByLabelText } = render(<CookingStatsCard {...defaultProps} />);

    // The button should have proper accessibility label
    const button = getByLabelText('View cooking history');
    expect(button).toBeTruthy();
  });

  it('maintains consistent layout with different stat values', () => {
    const { rerender, getByText } = render(<CookingStatsCard {...defaultProps} />);

    // Check initial render
    expect(getByText('5')).toBeTruthy();
    expect(getByText('3')).toBeTruthy();

    // Rerender with different values
    rerender(
      <CookingStatsCard
        totalCookedRecipes={25}
        currentStreak={7}
        lastCookedAt={Date.now() - 7200000} // 2 hours ago
        onViewHistory={jest.fn()}
      />
    );

    expect(getByText('25')).toBeTruthy();
    expect(getByText('7')).toBeTruthy();
  });
});
