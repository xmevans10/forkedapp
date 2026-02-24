import { render, screen, fireEvent } from '@testing-library/react-native';
import { PatchNotesOverlay } from '../PatchNotesOverlay';

let mockState: any = {};
const mockLoadLatest = jest.fn();
const mockDismissAll = jest.fn();
const mockSetIndex = jest.fn();

jest.mock('@stores/patchNotesStore', () => ({
  usePatchNotesStore: (selector?: any) => {
    const state = {
      notes: [],
      currentIndex: 0,
      isVisible: false,
      isLoading: false,
      loadLatest: mockLoadLatest,
      dismissAll: mockDismissAll,
      setIndex: mockSetIndex,
      ...mockState,
    };
    return selector ? selector(state) : state;
  },
}));

jest.mock('@contexts', () => ({
  useTheme: () => ({
    theme: 'light',
    colors: {
      overlay: 'rgba(0,0,0,0.4)',
      text: '#111',
      textSecondary: '#333',
    },
  }),
}));

jest.mock('expo-blur', () => ({
  BlurView: ({ children }: { children: any }) => children,
}));

jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children }: { children: any }) => children,
}));

jest.mock('react-native-safe-area-context', () => {
  const Actual = jest.requireActual('react-native-safe-area-context');
  return {
    ...Actual,
    SafeAreaView: ({ children }: { children: any }) => children,
  };
});

describe('PatchNotesOverlay', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockState = {};
  });

  it('renders nothing when not visible', () => {
    const { toJSON } = render(<PatchNotesOverlay />);
    expect(toJSON()).toBeNull();
  });

  it('renders content when visible', () => {
    mockState = {
      isVisible: true,
      notes: [
        {
          id: 'note-1',
          title: 'What’s new',
          body: 'Line one\nLine two',
          updatedAt: '2025-12-05T00:00:00.000Z',
          version: '1.0.0',
        },
      ],
    };

    render(<PatchNotesOverlay />);

    expect(screen.getByText(/what’s new/i)).toBeTruthy();
    expect(screen.getByText(/line one/i)).toBeTruthy();
    expect(screen.getByText(/line two/i)).toBeTruthy();
  });

  it('dismisses when button pressed', () => {
    mockState = {
      isVisible: true,
      notes: [
        {
          id: 'note-1',
          title: 'What’s new',
          body: 'Line one',
          updatedAt: '2025-12-05T00:00:00.000Z',
          version: '1.0.0',
        },
      ],
    };

    render(<PatchNotesOverlay />);

    fireEvent.press(screen.getByText(/got it/i));
    expect(mockDismissAll).toHaveBeenCalled();
  });
});



