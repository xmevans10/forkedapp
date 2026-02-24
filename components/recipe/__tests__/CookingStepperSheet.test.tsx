import { render, screen, fireEvent } from '@testing-library/react-native';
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
  const mockStoreActions = {
    toggleChecklist: jest.fn(),
    markSessionCompleted: jest.fn(),
    updateStepStatus: jest.fn(),
  };

  const mockStoreState = {
    steps: [
      { id: 'step_0', text: 'First step', status: 'pending' },
      { id: 'step_1', text: 'Second step', status: 'pending' },
    ],
    recipeName: 'Test Recipe',
    recipeDbId: null,
    ingredientChecklist: {
      Salt: false,
      Pepper: false,
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();

    mockUseRecipeStore.mockImplementation((selector: any) => {
      const mockState = {
        ...mockStoreState,
        ...mockStoreActions,
      };
      return typeof selector === 'function' ? selector(mockState) : undefined;
    });
  });

  it('renders recipe title and ingredient list', () => {
    render(<CookingStepperSheet visible={true} onClose={jest.fn()} recipeId="123" />);

    expect(screen.getByText(/test recipe/i)).toBeTruthy();
    expect(screen.getByText(/ingredients/i)).toBeTruthy();
    expect(screen.getByText(/salt/i)).toBeTruthy();
    expect(screen.getByText(/pepper/i)).toBeTruthy();
  });

  it('toggles ingredient checklist when ingredient is pressed', () => {
    render(<CookingStepperSheet visible={true} onClose={jest.fn()} recipeId="123" />);

    fireEvent.press(screen.getByText(/salt/i));
    expect(mockStoreActions.toggleChecklist).toHaveBeenCalledWith('ingredient', 'Salt');
  });

  it('updates step status when step is pressed', () => {
    render(<CookingStepperSheet visible={true} onClose={jest.fn()} recipeId="123" />);

    fireEvent.press(screen.getByText(/steps/i));
    fireEvent.press(screen.getByText(/first step/i));

    expect(mockStoreActions.updateStepStatus).toHaveBeenCalledWith('step_0', 'done');
  });

  it('completes cooking session when finish cooking is pressed', () => {
    const mockOnFinished = jest.fn();

    render(
      <CookingStepperSheet
        visible={true}
        onClose={jest.fn()}
        recipeId="123"
        onFinishedCooking={mockOnFinished}
      />
    );

    fireEvent.press(screen.getByText(/finish cooking/i));

    expect(mockStoreActions.markSessionCompleted).toHaveBeenCalledWith({ completionNote: undefined });
    expect(mockOnFinished).toHaveBeenCalled();
  });
});
