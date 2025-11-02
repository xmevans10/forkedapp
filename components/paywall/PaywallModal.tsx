import React, { useState, useCallback } from 'react';
import { View, Modal, StyleSheet, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@components/base';
import { BannerNotification } from '@components/base';
import { Button } from '@components/base';
import { useTheme } from '@contexts';
import { usePaywall } from '@contexts/PaywallProvider';
import { startProCheckout } from '@services/billing';
import { logTelemetry } from '@utils/telemetry';
import { spacing } from '@constants';

export const PaywallModal = () => {
  const { colors } = useTheme();
  const { isVisible, reason, closePaywall } = usePaywall();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleUpgrade = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    logTelemetry('paywall_cta_clicked', { reason: 'recipe_limit_hit' });

    try {
      logTelemetry('checkout_started');
      await startProCheckout();
      // Success will be handled by deep link in app/_layout.tsx
    } catch (error) {
      console.error('Checkout error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to start checkout';
      setError(errorMessage);
      logTelemetry('checkout_failed', { error: errorMessage });
      setIsLoading(false);
    }
  }, []);

  const handleClose = useCallback(() => {
    if (isLoading) {
      Alert.alert(
        'Checkout in Progress',
        'Please complete your purchase or wait for it to finish.',
        [{ text: 'OK' }]
      );
      return;
    }
    closePaywall();
  }, [isLoading, closePaywall]);

  const dismissError = useCallback(() => {
    setError(null);
  }, []);

  if (!isVisible) return null;

  return (
    <Modal
      visible={isVisible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Error Banner */}
        <BannerNotification
          message={error || ''}
          type="error"
          visible={!!error}
          onDismiss={dismissError}
          duration={0} // Don't auto-dismiss error banners
        />

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Header with Close Button */}
          <View style={styles.header}>
            <Button
              variant="ghost"
              size="sm"
              onPress={handleClose}
              accessibilityLabel="Close paywall"
              accessibilityHint="Dismiss the upgrade modal"
            >
              ✕
            </Button>
          </View>

          {/* Main Content */}
          <View style={styles.content}>
            {/* Icon */}
            <View style={styles.iconContainer}>
              <Ionicons
                name="star"
                size={64}
                color={colors.brandPrimaryLight}
              />
            </View>

            {/* Title */}
            <Text
              size="2xl"
              weight="bold"
              style={[styles.title, { color: colors.text }]}
            >
              Upgrade to Pro
            </Text>

            {/* Subtitle */}
            <Text
              size="lg"
              style={[styles.subtitle, { color: colors.textSecondary }]}
            >
              Unlock unlimited recipes and premium features
            </Text>

            {/* Value Props */}
            <View style={styles.valueProps}>
              <ValuePropItem
                icon="infinite"
                title="Unlimited Recipes"
                description="Generate as many recipes as you want"
              />
              <ValuePropItem
                icon="time-outline"
                title="Faster Generation"
                description="Skip the queue and get recipes instantly"
              />
              <ValuePropItem
                icon="restaurant-outline"
                title="Premium Planning"
                description="Access meal plans and grocery lists"
              />
            </View>

            {/* Pricing */}
            <View style={styles.pricing}>
              <Text
                size="3xl"
                weight="bold"
                style={[styles.price, { color: colors.brandPrimaryDark }]}
              >
                $9.99
              </Text>
              <Text
                size="lg"
                style={[styles.pricePeriod, { color: colors.textSecondary }]}
              >
                /month
              </Text>
            </View>

            <Text
              size="sm"
              style={[styles.pricingNote, { color: colors.textTertiary }]}
            >
              Cancel anytime • No setup fees
            </Text>
          </View>
        </ScrollView>

        {/* Fixed Bottom CTA */}
        <View style={[styles.ctaContainer, { backgroundColor: colors.background }]}>
          <Button
            onPress={handleUpgrade}
            loading={isLoading}
            fullWidth
            accessibilityLabel="Upgrade to Pro"
            accessibilityHint="Start the checkout process for Forked Pro subscription"
            style={styles.upgradeButton}
          >
            Upgrade to Pro
          </Button>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

interface ValuePropItemProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
}

const ValuePropItem = ({ icon, title, description }: ValuePropItemProps) => {
  const { colors } = useTheme();

  return (
    <View style={styles.valuePropItem}>
      <View style={[styles.valuePropIcon, { backgroundColor: colors.brandPrimaryLight + '20' }]}>
        <Ionicons
          name={icon}
          size={24}
          color={colors.brandPrimaryDark}
        />
      </View>
      <View style={styles.valuePropText}>
        <Text
          size="lg"
          weight="semibold"
          style={[styles.valuePropTitle, { color: colors.text }]}
        >
          {title}
        </Text>
        <Text
          size="base"
          style={[styles.valuePropDescription, { color: colors.textSecondary }]}
        >
          {description}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: spacing.xxl * 2, // Space for fixed CTA
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
  },
  iconContainer: {
    marginBottom: spacing.xl,
  },
  title: {
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    textAlign: 'center',
    marginBottom: spacing.xxl,
    lineHeight: 24,
  },
  valueProps: {
    width: '100%',
    marginBottom: spacing.xxl,
  },
  valuePropItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  valuePropIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.lg,
  },
  valuePropText: {
    flex: 1,
  },
  valuePropTitle: {
    marginBottom: spacing.xs,
  },
  valuePropDescription: {
    lineHeight: 20,
  },
  pricing: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: spacing.sm,
  },
  price: {
    marginRight: spacing.xs,
  },
  pricePeriod: {
    marginBottom: 8, // Align baseline
  },
  pricingNote: {
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  ctaContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl + spacing.md, // Extra bottom padding for safe area
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.1)',
  },
  upgradeButton: {
    backgroundColor: '#008F13', // brandPrimaryLight
    borderRadius: 12,
    paddingVertical: 16,
    minHeight: 56, // Larger tap target
  },
});
