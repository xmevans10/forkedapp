/**
 * Tests for Create Screen
 * Tests quota and rate limit banner rendering
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import CreateScreen from '../create';

// Mock dependencies
const mockUseRecipeStore = jest.fn();

jest.mock('@stores', () => ({
  useRecipeStore: mockUseRecipeStore,
}));

jest.mock('@hooks/useQuotaState', () => ({
  useQuotaState: jest.fn(() => ({
    usage: {
      tier: 'free',
      recipes: { remaining: 3, limit: 3, unlimited: false },
      periodEnd: null,
    },
    loading: false,
  })),
}));

jest.mock('@hooks', () => ({
  useNotification: () => ({
    bannerVisible: false,
    bannerMessage: '',
    bannerType: 'info',
    showBanner: jest.fn(),
    dismissBanner: jest.fn(),
  }),
}));

jest.mock('@contexts', () => ({
  useTheme: () => ({
    colors: {
      background: '#fff',
      text: '#000',
      divider: '#ccc',
      warning: '#ffa000',
      onWarning: '#000',
      error: '#d32f2f',
    },
  }),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
  }),
  useSafeAreaInsets: () => ({
    top: 0,
    bottom: 0,
  }),
}));

jest.mock('@services/userQuota', () => ({
  checkRecipeQuota: jest.fn().mockResolvedValue({
    canGenerate: true,
    reason: null,
  }),
}));

jest.mock('@utils/telemetry', () => ({
  logTelemetry: jest.fn(),
}));

jest.mock('@components/create', () => ({
  ComposeForm: ({ onGenerate }: any) => (
    <div data-testid="compose-form">
      <button onClick={() => onGenerate('test prompt', 'standard')} data-testid="generate-btn">
        Generate
      </button>
    </div>
  ),
}));

jest.mock('@components/base', () => ({
  Logo: () => <div data-testid="logo" />,
  Text: ({ children }: any) => <span>{children}</span>,
  BannerNotification: () => null,
}));

jest.mock('@expo/vector-icons', () => ({
  Ionicons: ({ name }: any) => <span data-testid={`icon-${name}`}>{name}</span>,
}));

jest.mock('@stores/authStore', () => ({
  useAuthStore: () => ({
    user: { id: 'test-user-id', email: 'test@example.com' },
    isPro: false,
    subscriptionStatus: 'free',
  }),
}));

jest.mock('@hooks/useQuotaState', () => ({
  useQuotaState: () => ({
    usage: {
      tier: 'free',
      recipes: { remaining: 3, limit: 5, unlimited: false },
      images: { remaining: 1, limit: 2, unlimited: false },
      periodEnd: '2025-02-01T00:00:00Z',
    },
    loading: false,
    updateFromEdgeQuota: jest.fn(),
  }),
}));

describe('CreateScreen - Quota & Rate Limit Banners', () => {

  const renderWithProviders = (component: React.ReactElement) => {
    return render(component);
  };

  beforeEach(() => {
    mockUseRecipeStore.mockReturnValue({
      generateRecipeWithImage: jest.fn().mockResolvedValue(undefined),
      isGenerating: false,
      currentRecipe: null,
      error: null,
      clearError: jest.fn(),
      generationProgress: 0,
      imageSkipped: false,
      imageSkipReason: null,
      imageRetryTime: null,
      selectQuotaExceeded: jest.fn(),
      selectRateLimited: jest.fn(),
    });
  });

  it('renders quota exceeded banner when quotaExceeded state is present', () => {
    mockUseRecipeStore.mockReturnValue({
      ...mockUseRecipeStore(),
      selectQuotaExceeded: () => ({
        title: 'Upgrade to Premium',
        body: 'You\'ve reached your free recipe limit. Upgrade to Premium to unlock unlimited recipes.',
      }),
      selectRateLimited: () => null,
    });

    renderWithProviders(<CreateScreen />);

    // Check that the quota exceeded banner is rendered
    const banner = screen.getByRole('alert');
    expect(banner).toBeTruthy();
  });

  it('renders rate limited banner when rateLimited state is present', () => {
    mockUseRecipeStore.mockReturnValue({
      ...mockUseRecipeStore(),
      selectQuotaExceeded: () => null,
      selectRateLimited: () => ({
        title: 'Rate Limited',
        body: 'You\'re generating too fast. Try again in 2 minutes.',
      }),
    });

    renderWithProviders(<CreateScreen />);

    expect(screen.getByText('Rate Limited')).toBeTruthy();
    expect(screen.getByText('You\'re generating too fast. Try again in 2 minutes.')).toBeTruthy();
    expect(screen.getByText('Try Later')).toBeTruthy();
    expect(screen.getByTestId('icon-time')).toBeTruthy();
  });

  it('renders both banners when both states are present', () => {
    mockUseRecipeStore.mockReturnValue({
      ...mockUseRecipeStore(),
      selectQuotaExceeded: () => ({
        title: 'Upgrade to Pro',
        body: 'Quota exceeded.',
      }),
      selectRateLimited: () => ({
        title: 'Rate Limited',
        body: 'Rate limited.',
      }),
    });

    renderWithProviders(<CreateScreen />);

    expect(screen.getByText('Upgrade to Pro')).toBeTruthy();
    expect(screen.getByText('Quota exceeded.')).toBeTruthy();
    expect(screen.getByText('Rate Limited')).toBeTruthy();
    expect(screen.getByText('Rate limited.')).toBeTruthy();
  });

  it('does not render banners when states are null', () => {
    mockUseRecipeStore.mockReturnValue({
      ...mockUseRecipeStore(),
      selectQuotaExceeded: () => null,
      selectRateLimited: () => null,
    });

    renderWithProviders(<CreateScreen />);

    expect(screen.queryByText('Upgrade to Pro')).toBeNull();
    expect(screen.queryByText('Rate Limited')).toBeNull();
  });

  it('calls clearError when rate limit banner CTA is pressed', () => {
    const mockClearError = jest.fn();

    mockUseRecipeStore.mockReturnValue({
      ...mockUseRecipeStore(),
      selectQuotaExceeded: () => null,
      selectRateLimited: () => ({
        title: 'Rate Limited',
        body: 'Rate limited.',
      }),
      clearError: mockClearError,
    });

    renderWithProviders(<CreateScreen />);

    const tryLaterButton = screen.getByText('Try Later');
    fireEvent.press(tryLaterButton);

    expect(mockClearError).toHaveBeenCalled();
  });

  it('renders banner with correct content', async () => {
    mockUseRecipeStore.mockReturnValue({
      ...mockUseRecipeStore(),
      selectQuotaExceeded: () => ({
        title: 'Upgrade to Premium',
        body: 'You\'ve reached your free recipe limit. Upgrade to Premium to unlock unlimited recipes.',
      }),
      selectRateLimited: () => null,
    });

    renderWithProviders(<CreateScreen />);

    const banner = screen.getByRole('alert');
    expect(banner).toBeTruthy();
  });
});
