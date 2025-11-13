/**
 * Quota Banner Component
 * Accessible banner for quota exceeded and rate limited scenarios
 */

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';

interface QuotaBannerProps {
  variant: 'paywall' | 'rate-limit';
  title: string;
  body: string;
  ctaLabel: string;
  onPress: () => void;
}

export const QuotaBanner: React.FC<QuotaBannerProps> = ({
  variant,
  title,
  body,
  ctaLabel,
  onPress,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const isPaywall = variant === 'paywall';
  const backgroundColor = isPaywall ? colors.warning : colors.error;
  const textColor = colors.onWarning;
  const iconName = isPaywall ? 'star' : 'time';

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor,
          paddingTop: insets.top || 16,
        },
      ]}
      accessible={true}
      accessibilityRole="alert"
      accessibilityLabel={`${title}. ${body}`}
      accessibilityHint={`Tap to ${ctaLabel.toLowerCase()}`}
    >
      <View style={styles.content}>
        <Ionicons
          name={iconName as any}
          size={24}
          color={textColor}
          style={styles.icon}
        />

        <View style={styles.textContainer}>
          <Text
            variant="subtitle1"
            style={[styles.title, { color: textColor }]}
          >
            {title}
          </Text>
          <Text
            variant="body2"
            style={[styles.body, { color: textColor }]}
          >
            {body}
          </Text>
        </View>

        <Text
          variant="button"
          style={[styles.cta, { color: textColor }]}
          onPress={onPress}
          suppressHighlighting={false}
        >
          {ctaLabel}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
  },
  icon: {
    marginRight: 12,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    fontWeight: '600',
    marginBottom: 4,
  },
  body: {
    lineHeight: 20,
  },
  cta: {
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});

