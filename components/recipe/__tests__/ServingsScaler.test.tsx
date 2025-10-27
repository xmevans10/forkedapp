import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { ServingsScaler } from '../ServingsScaler';

// Mock the theme context
jest.mock('@contexts', () => ({
  useTheme: () => ({
    colors: {
      text: '#000000',
      textSecondary: '#666666',
    },
  }),
}));

// Mock haptics
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: {
    Light: 'light',
  },
}));

describe('ServingsScaler', () => {
  const mockOnServingsChange = jest.fn();

  beforeEach(() => {
    mockOnServingsChange.mockClear();
  });

  it('should render all serving options', () => {
    const { getByText } = render(
      <ServingsScaler onServingsChange={mockOnServingsChange} />
    );
    
    expect(getByText('2')).toBeTruthy();
    expect(getByText('4')).toBeTruthy();
    expect(getByText('6')).toBeTruthy();
    expect(getByText('8')).toBeTruthy();
  });

  it('should call onChange with correct multiplier', () => {
    const { getByText } = render(
      <ServingsScaler 
        initialServings={4}
        onServingsChange={mockOnServingsChange} 
      />
    );
    
    fireEvent.press(getByText('6'));
    expect(mockOnServingsChange).toHaveBeenCalledWith(6, 1.5); // 6 / 4 = 1.5
  });

  it('should show multiplier text for non-default servings', () => {
    const { getByText } = render(
      <ServingsScaler 
        initialServings={4}
        onServingsChange={mockOnServingsChange} 
      />
    );
    
    // Check that multiplier text appears for 6 servings (1.5x)
    fireEvent.press(getByText('6'));
    expect(getByText('1½')).toBeTruthy();
  });

  it('should not call onChange when disabled', () => {
    const { getByText } = render(
      <ServingsScaler 
        onServingsChange={mockOnServingsChange}
        disabled={true}
      />
    );
    
    fireEvent.press(getByText('6'));
    expect(mockOnServingsChange).not.toHaveBeenCalled();
  });

  it('should use custom initial servings', () => {
    const { getByText } = render(
      <ServingsScaler 
        initialServings={2}
        onServingsChange={mockOnServingsChange} 
      />
    );
    
    fireEvent.press(getByText('4'));
    expect(mockOnServingsChange).toHaveBeenCalledWith(4, 2); // 4 / 2 = 2
  });
});
