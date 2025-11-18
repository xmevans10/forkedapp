import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react-native';
import { CookingStepperSheet } from '../CookingStepperSheet';

// Mock the stores
jest.mock('@stores', () => ({
  useRecipeStore: jest.fn(),
}));

jest.mock('@contexts', () => ({
  useTheme: () => ({
    colors: {
      background: '#FFFFFF',
      backgroundSecondary: '#F5F5F5',
      text: '#000000',
      textSecondary: '#666666',
      accentPrimary: '#007AFF',
      border: '#E5E5E5',
    },
  }),
}));

jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: {
    Light: 'light',
  },
  impactAsync: jest.fn(),
  NotificationFeedbackType: {
    Success: 'success',
  },
  notificationAsync: jest.fn(),
}));

jest.mock('expo-blur', () => ({
  BlurView: 'BlurView',
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

import { useRecipeStore } from '@stores';

const mockUseRecipeStore = useRecipeStore as jest.MockedFunction<typeof useRecipeStore>;

describe('CookingStepperSheet Store Integration', () => {
  beforeAll(() => {
    jest.useFakeTimers();
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  const flushAnimations = () => {
    act(() => {
      jest.runOnlyPendingTimers();
    });
  };

  const mockStoreActions = {
    advanceStep: jest.fn(),
    goToStep: jest.fn(),
    completeCurrentStep: jest.fn(),
    undoStep: jest.fn(),
    toggleChecklist: jest.fn(),
    startTimer: jest.fn(),
    pauseTimer: jest.fn(),
    resumeTimer: jest.fn(),
    resetTimer: jest.fn(),
    markSessionCompleted: jest.fn(),
    getTimersForStep: jest.fn().mockReturnValue([]),
    getTimerRemainingMs: jest.fn().mockReturnValue(0),
  };

  const mockStoreState = {
    stepIndex: 0,
    steps: [
      { id: 'step_0', text: 'First step', status: 'pending' },
      { id: 'step_1', text: 'Second step', status: 'pending' },
      { id: 'step_2', text: 'Third step', status: 'pending' },
    ],
    recipeName: 'Test Recipe',
    ingredientChecklist: {},
    sessionStatus: 'active',
    recipeId: '123',
  };

  beforeEach(() => {
    jest.clearAllMocks();

    // Mock all selectors and actions
    mockUseRecipeStore.mockImplementation((selector) => {
      if (typeof selector === 'function') {
        const mockState = {
          ...mockStoreState,
          ...mockStoreActions,
        };
        return selector(mockState);
      }
      return mockStoreActions[selector as keyof typeof mockStoreActions] || mockStoreState[selector as keyof typeof mockStoreState];
    });
  });

  it('displays current step from store', () => {
    render(<CookingStepperSheet visible={true} onClose={jest.fn()} recipeId="123" />);

    expect(screen.getByText('Test Recipe')).toBeTruthy();
    expect(screen.getByText('Step 1 of 3')).toBeTruthy();
    expect(screen.getByText('First step')).toBeTruthy();
  });

  it('calls advanceStep when next button is pressed', async () => {
    render(<CookingStepperSheet visible={true} onClose={jest.fn()} recipeId="123" />);

    const nextButton = screen.getByTestId('cooking-stepper-next-button');
    fireEvent.press(nextButton);
    flushAnimations();

    expect(mockStoreActions.advanceStep).toHaveBeenCalled();
  });

  it('calls goToStep with previous index when previous button is pressed', async () => {
    // Set step index to 1 so previous button is enabled
    mockUseRecipeStore.mockImplementation((selector) => {
      if (typeof selector === 'function') {
        return selector({
          ...mockStoreState,
          stepIndex: 1,
          ...mockStoreActions,
        });
      }
      return selector === 'stepIndex' ? 1 : mockStoreActions[selector as keyof typeof mockStoreActions] || mockStoreState[selector as keyof typeof mockStoreState];
    });

    render(<CookingStepperSheet visible={true} onClose={jest.fn()} recipeId="123" />);

    const prevButton = screen.getByTestId('cooking-stepper-previous-button');
    fireEvent.press(prevButton);
    flushAnimations();

    expect(mockStoreActions.goToStep).toHaveBeenCalledWith(0);
  });

  it('calls completeCurrentStep when step is marked complete', () => {
    render(<CookingStepperSheet visible={true} onClose={jest.fn()} recipeId="123" />);

    const stepToggle = screen.getByTestId('cooking-stepper-step-toggle');
    fireEvent.press(stepToggle);

    expect(mockStoreActions.completeCurrentStep).toHaveBeenCalled();
  });

  it('calls undoStep when completed step is pressed again', () => {
    // Mock step as completed
    mockUseRecipeStore.mockImplementation((selector) => {
      if (typeof selector === 'function') {
        return selector({
          ...mockStoreState,
          steps: [
            { id: 'step_0', text: 'First step', status: 'done' },
            { id: 'step_1', text: 'Second step', status: 'pending' },
            { id: 'step_2', text: 'Third step', status: 'pending' },
          ],
          ...mockStoreActions,
        });
      }
      return selector === 'steps' ? [
        { id: 'step_0', text: 'First step', status: 'done' },
        { id: 'step_1', text: 'Second step', status: 'pending' },
        { id: 'step_2', text: 'Third step', status: 'pending' },
      ] : mockStoreActions[selector as keyof typeof mockStoreActions] || mockStoreState[selector as keyof typeof mockStoreState];
    });

    render(<CookingStepperSheet visible={true} onClose={jest.fn()} recipeId="123" />);

    const stepToggle = screen.getByTestId('cooking-stepper-step-toggle');
    fireEvent.press(stepToggle);

    expect(mockStoreActions.undoStep).toHaveBeenCalled();
  });

  it('displays completed step status correctly', () => {
    // Mock step as completed
    mockUseRecipeStore.mockImplementation((selector) => {
      if (typeof selector === 'function') {
        return selector({
          ...mockStoreState,
          steps: [
            { id: 'step_0', text: 'First step', status: 'done' },
            { id: 'step_1', text: 'Second step', status: 'pending' },
            { id: 'step_2', text: 'Third step', status: 'pending' },
          ],
          ...mockStoreActions,
        });
      }
      return selector === 'steps' ? [
        { id: 'step_0', text: 'First step', status: 'done' },
        { id: 'step_1', text: 'Second step', status: 'pending' },
        { id: 'step_2', text: 'Third step', status: 'pending' },
      ] : mockStoreActions[selector as keyof typeof mockStoreActions] || mockStoreState[selector as keyof typeof mockStoreState];
    });

    render(<CookingStepperSheet visible={true} onClose={jest.fn()} recipeId="123" />);

    expect(screen.getByText('tap to undo')).toBeTruthy();
  });

  it('closes when session recipe ID does not match', () => {
    const mockOnClose = jest.fn();

    // Mock different recipe ID
    mockUseRecipeStore.mockImplementation((selector) => {
      if (typeof selector === 'function') {
        return selector({
          ...mockStoreState,
          recipeId: '999', // Different from prop
          ...mockStoreActions,
        });
      }
      return selector === 'recipeId' ? '999' : mockStoreActions[selector as keyof typeof mockStoreActions] || mockStoreState[selector as keyof typeof mockStoreState];
    });

    render(<CookingStepperSheet visible={true} onClose={mockOnClose} recipeId="123" />);

    expect(mockOnClose).toHaveBeenCalled();
  });

  it('does not render when session is not active', () => {
    mockUseRecipeStore.mockImplementation((selector) => {
      if (typeof selector === 'function') {
        return selector({
          ...mockStoreState,
          sessionStatus: 'idle',
          ...mockStoreActions,
        });
      }
      return selector === 'sessionStatus' ? 'idle' : mockStoreActions[selector as keyof typeof mockStoreActions] || mockStoreState[selector as keyof typeof mockStoreState];
    });

    const { toJSON } = render(<CookingStepperSheet visible={true} onClose={jest.fn()} recipeId="123" />);
    expect(toJSON()).toBeNull();
  });

  it('renders the finished cooking CTA in the footer once all steps are complete', () => {
    mockUseRecipeStore.mockImplementation((selector) => {
      if (typeof selector === 'function') {
        return selector({
          ...mockStoreState,
          steps: mockStoreState.steps.map((step) => ({ ...step, status: 'done' })),
          ...mockStoreActions,
        });
      }
      return mockStoreActions[selector as keyof typeof mockStoreActions] || mockStoreState[selector as keyof typeof mockStoreState];
    });

    render(<CookingStepperSheet visible={true} onClose={jest.fn()} recipeId="123" />);

    expect(screen.getByTestId('finished-cooking-button')).toBeTruthy();
    expect(screen.getByText('finished cooking')).toBeTruthy();
  });

  it('does not render the finished cooking CTA until steps are complete', () => {
    render(<CookingStepperSheet visible={true} onClose={jest.fn()} recipeId="123" />);

    expect(screen.queryByTestId('finished-cooking-button')).toBeNull();
  });

  it('invokes markSessionCompleted and onFinishedCooking when finished cooking CTA is pressed', () => {
    const mockOnClose = jest.fn();
    const mockOnFinished = jest.fn();
    mockUseRecipeStore.mockImplementation((selector) => {
      if (typeof selector === 'function') {
        return selector({
          ...mockStoreState,
          steps: mockStoreState.steps.map((step) => ({ ...step, status: 'done' })),
          ...mockStoreActions,
        });
      }
      return mockStoreActions[selector as keyof typeof mockStoreActions] || mockStoreState[selector as keyof typeof mockStoreState];
    });

    render(
      <CookingStepperSheet
        visible={true}
        onClose={mockOnClose}
        recipeId="123"
        onFinishedCooking={mockOnFinished}
      />
    );

    const finishedButton = screen.getByTestId('finished-cooking-button');
    fireEvent.press(finishedButton);

    expect(mockStoreActions.markSessionCompleted).toHaveBeenCalledWith({ completionNote: undefined });
    expect(mockOnFinished).toHaveBeenCalled();
  });
});
