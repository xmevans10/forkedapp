import React, { useRef } from 'react';
import { View, TouchableOpacity, StyleSheet, Animated, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import * as Haptics from 'expo-haptics';

interface StickyCTAProps {
  onGenerate: () => Promise<void>;
  onSurpriseMe: () => Promise<void>;
  isGenerating: boolean;
  canGenerate: boolean;
}

export function StickyCTA({ onGenerate, onSurpriseMe, isGenerating, canGenerate }: StickyCTAProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const scaleAnim = useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 12,
      bounciness: 8,
    }).start();
  }, [scaleAnim]);

  const handleGenerate = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await onGenerate();
  };

  const handleSurpriseMe = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await onSurpriseMe();
  };

  return (
    <Animated.View
      style={[
        styles.container,
        {
          paddingBottom: insets.bottom + 12,
          transform: [{ scale: scaleAnim }],
        },
      ]}
    >
      <View style={[styles.content, { backgroundColor: colors.accentPrimary }]}>
        <TouchableOpacity
          onPress={handleGenerate}
          disabled={!canGenerate || isGenerating}
          style={[styles.primaryAction, { opacity: canGenerate ? 1 : 0.5 }]}
        >
          {isGenerating ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="white" />
              <Text size="xs" style={{ color: 'white', marginLeft: 6, fontWeight: '600' }}>
                generating…
              </Text>
            </View>
          ) : (
            <Text size="sm" style={{ color: 'white', fontWeight: 'bold' }}>
              Generate recipe
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleSurpriseMe}
          disabled={isGenerating}
          style={[styles.secondaryAction, { opacity: isGenerating ? 0.3 : 1 }]}
        >
          <Text size="xs" style={{ color: colors.accentPrimary, fontWeight: '600' }}>
            Surprise me
          </Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'transparent',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginHorizontal: 12,
    borderRadius: 16,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  primaryAction: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryAction: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

