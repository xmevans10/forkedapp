import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { OnboardingScreen } from '@components/onboarding';

export default function Onboarding() {
  return (
    <>
      <StatusBar style="dark" />
      <OnboardingScreen />
    </>
  );
}
