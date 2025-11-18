import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@components/base';
import { useTheme } from '@contexts';

interface ContinueButtonProps {
  onPress: () => void;
  style?: any;
}

export function ContinueButton({ onPress, style }: ContinueButtonProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, style]}>
      <Button
        variant="ghost"
        size="sm"
        onPress={onPress}
        accessibilityLabel="Continue to next slide"
        accessibilityHint="Tap to proceed to the next onboarding screen"
      >
        continue
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
});

