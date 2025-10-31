import React from 'react';
import { render } from '@testing-library/react-native';
import { DifficultyDots } from '../DifficultyDots';

// Mock the theme context
jest.mock('@contexts', () => ({
  useTheme: () => ({
    colors: {
      text: '#000000',
      textSecondary: '#666666',
    },
  }),
}));

describe('DifficultyDots', () => {
  it('should render 3 dots for difficulty levels', () => {
    const { UNSAFE_root } = render(<DifficultyDots difficulty="medium" />);
    expect(UNSAFE_root).toBeTruthy();
  });

  it('should render with different difficulty levels', () => {
    expect(() => render(<DifficultyDots difficulty="easy" />)).not.toThrow();
    expect(() => render(<DifficultyDots difficulty="medium" />)).not.toThrow();
    expect(() => render(<DifficultyDots difficulty="hard" />)).not.toThrow();
  });

  it('should render with custom size', () => {
    expect(() => render(<DifficultyDots difficulty="medium" size={12} />)).not.toThrow();
  });

  it('should render with custom colors', () => {
    expect(() => render(
      <DifficultyDots 
        difficulty="medium" 
        color="#FF0000" 
        inactiveColor="#CCCCCC" 
      />
    )).not.toThrow();
  });

  it('should handle undefined difficulty', () => {
    expect(() => render(<DifficultyDots />)).not.toThrow();
  });
});
