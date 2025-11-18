/**
 * Tests for CookingStatsCard component
 */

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

describe('CookingStatsCard', () => {
  const defaultProps = {
    totalCookedRecipes: 5,
    currentStreak: 3,
    onViewHistory: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders all cooking stats correctly', () => {
    const { getByText } = render(<CookingStatsCard {...defaultProps} />);

    expect(getByText('5')).toBeTruthy();
    expect(getByText('Total Recipes')).toBeTruthy();
    expect(getByText('3')).toBeTruthy();
    expect(getByText('Day Streak')).toBeTruthy();
    expect(getByText('History')).toBeTruthy();
  });

  it('displays "Cooking Activity" header with icon', () => {
    const { getByText } = render(<CookingStatsCard {...defaultProps} />);

    expect(getByText('Cooking Activity')).toBeTruthy();
  });

  it('displays "History" button', () => {
    const { getByText } = render(<CookingStatsCard {...defaultProps} />);

    expect(getByText('History')).toBeTruthy();
  });

  it('calls onViewHistory when History button is pressed', () => {
    const { getByText } = render(<CookingStatsCard {...defaultProps} />);

    const historyButton = getByText('History');
    fireEvent.press(historyButton);

    expect(defaultProps.onViewHistory).toHaveBeenCalledTimes(1);
  });


  it('handles zero values correctly', () => {
    const { getByText, getAllByText } = render(
      <CookingStatsCard
        totalCookedRecipes={0}
        currentStreak={0}
        onViewHistory={jest.fn()}
      />
    );

    // Should have two "0" texts (one for recipes, one for streak)
    const zeroElements = getAllByText('0');
    expect(zeroElements).toHaveLength(2);
    expect(getByText('Total Recipes')).toBeTruthy();
    expect(getByText('Day Streak')).toBeTruthy();
    expect(getByText('History')).toBeTruthy();
  });

  it('handles large numbers correctly', () => {
    const { getByText } = render(
      <CookingStatsCard
        totalCookedRecipes={999}
        currentStreak={365}
        onViewHistory={jest.fn()}
      />
    );

    expect(getByText('999')).toBeTruthy();
    expect(getByText('365')).toBeTruthy();
    expect(getByText('History')).toBeTruthy();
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
        onViewHistory={jest.fn()}
      />
    );

    expect(getByText('25')).toBeTruthy();
    expect(getByText('7')).toBeTruthy();
  });
});
