import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { logTelemetry } from '@utils/telemetry';

interface PaywallState {
  isVisible: boolean;
  reason?: string;
  pendingAction?: () => void;
}

interface PaywallContextType {
  isVisible: boolean;
  reason?: string;
  openPaywall: (options: { reason: string; onSuccessResume: () => void }) => void;
  closePaywall: () => void;
  resumePendingAction: () => void;
}

const PaywallContext = createContext<PaywallContextType | undefined>(undefined);

interface PaywallProviderProps {
  children: ReactNode;
}

export const PaywallProvider = ({ children }: PaywallProviderProps) => {
  const [state, setState] = useState<PaywallState>({
    isVisible: false,
    reason: undefined,
    pendingAction: undefined,
  });

  const openPaywall = useCallback(({ reason, onSuccessResume }: { reason: string; onSuccessResume: () => void }) => {
    logTelemetry('paywall_opened', { reason });
    setState({
      isVisible: true,
      reason,
      pendingAction: onSuccessResume,
    });
  }, []);

  const closePaywall = useCallback(() => {
    logTelemetry('paywall_closed', { reason: state.reason });
    setState({
      isVisible: false,
      reason: undefined,
      pendingAction: undefined,
    });
  }, [state.reason]);

  const resumePendingAction = useCallback(() => {
    if (state.pendingAction) {
      state.pendingAction();
      logTelemetry('paywall_action_resumed', { reason: state.reason });
    }
    closePaywall();
  }, [state, closePaywall]);

  const value: PaywallContextType = {
    isVisible: state.isVisible,
    reason: state.reason,
    openPaywall,
    closePaywall,
    resumePendingAction,
  };

  return <PaywallContext.Provider value={value}>{children}</PaywallContext.Provider>;
};

export const usePaywall = () => {
  const context = useContext(PaywallContext);
  if (context === undefined) {
    throw new Error('usePaywall must be used within a PaywallProvider');
  }
  return context;
};

// Global helper for non-component contexts (like services)
let paywallManager: PaywallContextType | null = null;

export const setPaywallManager = (manager: PaywallContextType) => {
  paywallManager = manager;
};

export const getPaywallManager = () => {
  if (!paywallManager) {
    throw new Error('Paywall manager not initialized. Make sure PaywallProvider is mounted.');
  }
  return paywallManager;
};
