import React, { ReactNode } from 'react';
import { usePlacement } from 'expo-superwall';
import { logTelemetry } from '@utils/telemetry';

interface PaywallGateProps {
  placement: string;
  children: ReactNode;
  onSuccess?: () => void;
  onDismiss?: (result: any) => void;
  onError?: (error: Error) => void;
}

/**
 * PaywallGate Component
 * Renders children and triggers a Superwall paywall on demand via a placement
 * Used to gate premium features like unlimited recipe generation
 */
export function PaywallGate({
  placement,
  children,
  onSuccess,
  onDismiss,
  onError,
}: PaywallGateProps) {
  const { registerPlacement, isPresenting } = usePlacement({
    onPresent: (info) => {
      logTelemetry('paywall_presented', { placement });
      console.log(`[PaywallGate] Paywall presented for placement: ${placement}`, info);
    },
    onDismiss: (_, result) => {
      logTelemetry('paywall_dismissed', { placement, result });
      console.log(`[PaywallGate] Paywall dismissed for placement: ${placement}`, result);
      onDismiss?.(result);
    },
    onError: (error) => {
      logTelemetry('paywall_error', { placement, error: error.message });
      console.error(`[PaywallGate] Paywall error for placement: ${placement}`, error);
      onError?.(error);
    },
  });

  const handleShowPaywall = async () => {
    try {
      logTelemetry('paywall_gate_triggered', { placement });
      await registerPlacement({ placement });
      onSuccess?.();
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      onError?.(err);
    }
  };

  return React.cloneElement(children as React.ReactElement, {
    onShowPaywall: handleShowPaywall,
    isPaywallPresenting: isPresenting,
  });
}


