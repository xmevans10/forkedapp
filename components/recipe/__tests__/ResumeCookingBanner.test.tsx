import { render, screen, fireEvent } from '@testing-library/react-native';
import { ResumeCookingBanner } from '../ResumeCookingBanner';

// Mock the stores
let mockStoreState: any = {};

jest.mock('@stores', () => ({
  useRecipeStore: jest.fn((selector) => {
    if (typeof selector === 'function') {
      return selector(mockStoreState);
    }
    return mockStoreState;
  }),
}));

jest.mock('@contexts', () => ({
  useTheme: () => ({
    colors: {
      accentPrimary: '#007AFF',
      background: '#FFFFFF',
    },
  }),
}));

jest.mock('expo-router', () => ({
  useRouter: jest.fn(),
}));

import { useRouter } from 'expo-router';

const mockUseRouter = useRouter as jest.MockedFunction<typeof useRouter>;

describe('ResumeCookingBanner', () => {
  const mockRouter = {
    push: jest.fn(),
    back: jest.fn(),
    canGoBack: jest.fn(),
    canDismiss: jest.fn(),
    navigate: jest.fn(),
    replace: jest.fn(),
    reload: jest.fn(),
    prefetch: jest.fn(),
    setParams: jest.fn(),
    dismiss: jest.fn(),
    dismissAll: jest.fn(),
    goBack: jest.fn(),
    dismissTo: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseRouter.mockReturnValue(mockRouter);
    // Reset mock store state for each test
    mockStoreState = {};
  });

  it('renders nothing when session is not active', () => {
    mockStoreState = {
      selectHasActiveCookingSession: () => false,
      recipeName: 'Test Recipe',
      stepIndex: 0,
      steps: [],
      recipeId: '123',
    };

    const { toJSON } = render(<ResumeCookingBanner />);
    expect(toJSON()).toBeNull();
  });

  it('renders nothing when recipeId is missing', () => {
    mockStoreState = {
      selectHasActiveCookingSession: () => true,
      recipeName: 'Test Recipe',
      stepIndex: 0,
      steps: [],
      recipeId: null,
    };

    const { toJSON } = render(<ResumeCookingBanner />);
    expect(toJSON()).toBeNull();
  });

  it('renders nothing when recipeName is missing', () => {
    mockStoreState = {
      selectHasActiveCookingSession: () => true,
      recipeName: null,
      stepIndex: 0,
      steps: [],
      recipeId: '123',
    };

    const { toJSON } = render(<ResumeCookingBanner />);
    expect(toJSON()).toBeNull();
  });

  it('renders banner with correct content when session is active', () => {
    mockStoreState = {
      selectHasActiveCookingSession: () => true,
      recipeName: 'Test Recipe',
      stepIndex: 2,
      steps: [
        { id: 'step-1', text: 'Step 1', status: 'done' },
        { id: 'step-2', text: 'Step 2', status: 'done' },
        { id: 'step-3', text: 'Step 3', status: 'in_progress' },
        { id: 'step-4', text: 'Step 4', status: 'pending' },
      ], // 4 steps total
      recipeId: '123',
    };

    render(<ResumeCookingBanner />);

    expect(screen.getByText(/resume cooking/i)).toBeTruthy();
    expect(screen.getByText(/Test Recipe/i)).toBeTruthy();
    expect(screen.getByText(/Step 3 of 4/i)).toBeTruthy();
  });

  it('navigates to recipe detail when pressed', () => {
    mockStoreState = {
      selectHasActiveCookingSession: () => true,
      recipeName: 'Test Recipe',
      stepIndex: 0,
      steps: [{ id: 'step-1', text: 'Step 1', status: 'pending' }],
      recipeId: '123',
    };

    render(<ResumeCookingBanner />);

    const banner = screen.getByText(/resume cooking/i);
    fireEvent.press(banner);

    expect(mockRouter.push).toHaveBeenCalledWith('/recipe/123?openStepper=true');
  });

  it('displays correct step progress', () => {
    mockStoreState = {
      selectHasActiveCookingSession: () => true,
      recipeName: 'Pasta Carbonara',
      stepIndex: 1,
      steps: [
        { id: 'step-1', text: 'Step 1', status: 'done' },
        { id: 'step-2', text: 'Step 2', status: 'in_progress' },
        { id: 'step-3', text: 'Step 3', status: 'pending' },
        { id: 'step-4', text: 'Step 4', status: 'pending' },
        { id: 'step-5', text: 'Step 5', status: 'pending' },
      ], // 5 steps total
      recipeId: '456',
    };

    render(<ResumeCookingBanner />);

    expect(screen.getByText('Pasta Carbonara • Step 2 of 5')).toBeTruthy();
  });
});
