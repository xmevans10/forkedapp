import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import { OnboardingScreen } from '@components/onboarding';

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
};

jest.mock('expo-router', () => {
  const actual = jest.requireActual('expo-router');
  return {
    ...actual,
    useRouter: () => mockRouter,
    router: mockRouter,
  };
});

jest.mock('../components/onboarding/TypingText', () => {
  const React = require('react');
  return {
    TypingText: ({ onDone, isVisible = true }: { onDone?: () => void; isVisible?: boolean }) => {
      React.useEffect(() => {
        if (isVisible) {
          onDone?.();
        }
      }, [isVisible, onDone]);
      return null;
    },
  };
});

jest.mock('@stores', () => ({
  useAuthStore: jest.fn(),
}));

jest.mock('@contexts', () => ({
  useTheme: () => ({
    colors: {
      background: '#ffffff',
      backgroundSecondary: '#f6f6f6',
      text: '#111111',
      textSecondary: '#666666',
      brandPrimaryDark: '#1a1a1a',
    },
  }),
}));

const originalWarn = console.warn;
let warnSpy: jest.SpyInstance;

beforeAll(() => {
  warnSpy = jest.spyOn(console, 'warn').mockImplementation((message?: any, ...optionalParams: any[]) => {
    if (typeof message === 'string' && message.includes('SafeAreaView has been deprecated')) {
      return;
    }
    originalWarn.call(console, message, ...optionalParams);
  });
});

afterAll(() => {
  warnSpy.mockRestore();
});

const LAST_SLIDE_INDEX = 4;
const SLIDE_TIMER_BUFFER_MS = 1000;

describe('OnboardingScreen integration', () => {
  const { useAuthStore } = require('@stores');

  const advanceAnimations = async () => {
    await act(async () => {
      jest.advanceTimersByTime(SLIDE_TIMER_BUFFER_MS);
    });
  };

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockRouter.replace.mockClear();
    mockRouter.push.mockClear();
    mockRouter.back.mockClear();
  });

  afterEach(async () => {
    await act(async () => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
  });

  it('completes onboarding and routes authenticated users to /(tabs)', async () => {
    const completeOnboarding = jest.fn().mockResolvedValue({ error: null });
    useAuthStore.mockReturnValue({
      isAuthenticated: true,
      completeOnboarding,
    });

    const { getByText } = render(
      <OnboardingScreen initialSlideIndex={LAST_SLIDE_INDEX} />
    );

    await advanceAnimations();

    fireEvent.press(getByText(/continue/i));

    await waitFor(() => expect(completeOnboarding).toHaveBeenCalledTimes(1));
    expect(mockRouter.replace).toHaveBeenCalledWith('/(tabs)');
  });

  it('routes guests to /auth even if onboarding completion fails', async () => {
    const completeOnboarding = jest.fn().mockRejectedValue(new Error('network'));
    useAuthStore.mockReturnValue({
      isAuthenticated: false,
      completeOnboarding,
    });

    const { getByText } = render(
      <OnboardingScreen initialSlideIndex={LAST_SLIDE_INDEX} />
    );

    await advanceAnimations();

    fireEvent.press(getByText(/continue/i));

    await waitFor(() => expect(completeOnboarding).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/auth'));
  });
});
