/**
 * PaywallModal Component
 * Full-screen modal displaying tier comparison and upgrade options
 */

import React, { useState, useEffect } from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet, Platform, Linking, Alert, ActivityIndicator, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, Button } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import type { QuotaCheck, SubscriptionTier } from '@types/billing';
import { useBillingStore } from '@stores';
import { useAuthStore } from '@stores/authStore';
import { createStripeCheckoutSession } from '@services/billing';

interface PaywallModalProps {
  visible: boolean;
  onClose: () => void;
  quotaCheck?: QuotaCheck;
  onUpgrade: (tier: 'plus' | 'pro') => void;
}

interface TierCardData {
  tier: SubscriptionTier;
  displayName: string;
  price: string;
  priceSubtext: string;
  recommended?: boolean;
  features: string[];
  gradientColors: string[];
}

const TIER_DATA: TierCardData[] = [
  {
    tier: 'free',
    displayName: 'Free',
    price: '$0',
    priceSubtext: 'forever',
    features: [
      '10 AI recipes per month',
      '3 recipe images',
      'Basic recipe features',
      'Save to cookbook',
      'Community access',
    ],
    gradientColors: ['#6B7280', '#4B5563'],
  },
  {
    tier: 'plus',
    displayName: 'Plus',
    price: '$7.99',
    priceSubtext: 'per month',
    recommended: true,
    features: [
      '100 AI recipes per month',
      '30 recipe images',
      'Unlimited captions & remixes',
      'Priority support',
      'Advanced sharing',
      'Recipe collections',
    ],
    gradientColors: ['#8B5CF6', '#6366F1'],
  },
  {
    tier: 'pro',
    displayName: 'Pro',
    price: '$14.99',
    priceSubtext: 'per month',
    features: [
      '500 AI recipes per month',
      'Unlimited images',
      'Everything in Plus',
      'Priority AI generation',
      'Early access to features',
      'Premium recipe styles',
    ],
    gradientColors: ['#F59E0B', '#EF4444'],
  },
];

export function PaywallModal({ visible, onClose, quotaCheck, onUpgrade }: PaywallModalProps) {
  const { colors } = useTheme();
  const { tierConfigs, refreshAll } = useBillingStore();
  const { user } = useAuthStore();
  const [selectedTier, setSelectedTier] = useState<'plus' | 'pro'>('plus');
  const [isProcessing, setIsProcessing] = useState(false);

  // Update tier configs from store if available
  useEffect(() => {
    if (tierConfigs.length > 0) {
      // Could update TIER_DATA dynamically here if needed
    }
  }, [tierConfigs]);

  const handleUpgrade = async () => {
    if (!user) {
      Alert.alert('Error', 'You must be logged in to upgrade');
      return;
    }

    setIsProcessing(true);
    
    try {
      // Create Stripe checkout session
      const { session, error } = await createStripeCheckoutSession(
        user.id,
        selectedTier,
        'app://settings/account?payment=success', // Success deep link
        'app://settings/account?payment=canceled' // Cancel deep link
      );

      if (error || !session) {
        Alert.alert(
          'Error',
          'Unable to start checkout process. Please try again or contact support.',
          [{ text: 'OK' }]
        );
        setIsProcessing(false);
        return;
      }

      // Open Stripe Checkout in browser
      const supported = await Linking.canOpenURL(session.url);
      if (supported) {
        await Linking.openURL(session.url);
        
        // Close modal and refresh entitlements after a delay
        // (User will return to app after completing checkout)
        setTimeout(() => {
          onClose();
          if (user.id) {
            refreshAll(user.id);
          }
        }, 1000);
      } else {
        Alert.alert('Error', 'Unable to open checkout page', [{ text: 'OK' }]);
      }
    } catch (error) {
      console.error('[PaywallModal] Checkout error:', error);
      Alert.alert(
        'Error',
        'An unexpected error occurred. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const renderTierCard = (tierData: TierCardData) => {
    const isSelected = tierData.tier === selectedTier;
    const isFree = tierData.tier === 'free';

    return (
      <TouchableOpacity
        key={tierData.tier}
        onPress={() => !isFree && setSelectedTier(tierData.tier as 'plus' | 'pro')}
        disabled={isFree}
        style={[
          styles.tierCard,
          isSelected && styles.tierCardSelected,
          isFree && styles.tierCardFree,
        ]}
      >
        {tierData.recommended && (
          <View style={styles.recommendedBadge}>
            <Text size="xs" weight="bold" style={{ color: '#FFFFFF' }}>
              RECOMMENDED
            </Text>
          </View>
        )}

        <LinearGradient
          colors={tierData.gradientColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.tierHeader}
        >
          <Text size="xl" weight="bold" style={{ color: '#FFFFFF' }}>
            {tierData.displayName}
          </Text>
          <View style={styles.priceContainer}>
            <Text size="2xl" weight="bold" style={{ color: '#FFFFFF' }}>
              {tierData.price}
            </Text>
            <Text size="sm" style={{ color: 'rgba(255, 255, 255, 0.8)' }}>
              {tierData.priceSubtext}
            </Text>
          </View>
        </LinearGradient>

        <View style={styles.tierFeatures}>
          {tierData.features.map((feature, index) => (
            <View key={index} style={styles.featureRow}>
              <Ionicons
                name="checkmark-circle"
                size={20}
                color={isFree ? colors.textSecondary : colors.primary}
              />
              <Text
                size="sm"
                style={[
                  styles.featureText,
                  { color: isFree ? colors.textSecondary : colors.text },
                ]}
              >
                {feature}
              </Text>
            </View>
          ))}
        </View>

        {!isFree && isSelected && (
          <View style={[styles.selectedIndicator, { backgroundColor: colors.primary }]}>
            <Ionicons name="checkmark" size={20} color="#FFFFFF" />
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <Modal 
      visible={visible} 
      onRequestClose={onClose} 
      animationType="slide"
      presentationStyle="pageSheet"
    >
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <View style={[styles.container, { backgroundColor: colors.background }]}>
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View>
              <Text size="2xl" weight="bold">
                Unlock Unlimited Creativity
              </Text>
              {quotaCheck && !quotaCheck.allowed && (
                <Text size="sm" style={{ color: colors.textSecondary, marginTop: 4 }}>
                  You've used {quotaCheck.recipes_used} of {quotaCheck.recipes_quota} recipes this
                  month
                </Text>
              )}
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={28} color={colors.text} />
            </TouchableOpacity>
          </View>

        {/* Tier Cards */}
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.tiersContainer}>
            {TIER_DATA.map((tierData) => renderTierCard(tierData))}
          </View>

          {/* Additional Info */}
          <View style={styles.infoSection}>
            <View style={styles.infoRow}>
              <Ionicons name="shield-checkmark" size={20} color={colors.primary} />
              <Text size="sm" style={[styles.infoText, { color: colors.textSecondary }]}>
                Cancel anytime, no questions asked
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Ionicons name="card" size={20} color={colors.primary} />
              <Text size="sm" style={[styles.infoText, { color: colors.textSecondary }]}>
                Secure payment processing via Stripe
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Ionicons name="sync" size={20} color={colors.primary} />
              <Text size="sm" style={[styles.infoText, { color: colors.textSecondary }]}>
                Quota resets automatically each month
              </Text>
            </View>
          </View>
        </ScrollView>

        {/* Footer with CTA */}
        <View style={[styles.footer, { borderTopColor: colors.border }]}>
          <Button
            onPress={handleUpgrade}
            variant="primary"
            size="lg"
            style={styles.upgradeButton}
            disabled={isProcessing}
          >
            {isProcessing ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ActivityIndicator size="small" color="#FFFFFF" />
                <Text size="md" weight="semibold" style={{ color: '#FFFFFF' }}>
                  Processing...
                </Text>
              </View>
            ) : (
              <Text size="md" weight="semibold" style={{ color: '#FFFFFF' }}>
                Get {selectedTier === 'plus' ? 'Plus' : 'Pro'} - $
                {selectedTier === 'plus' ? '7.99' : '14.99'}/month
              </Text>
            )}
          </Button>
          <TouchableOpacity onPress={onClose} style={styles.maybeLaterButton} disabled={isProcessing}>
            <Text size="sm" style={{ color: colors.textSecondary }}>
              Maybe later
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 60 : 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
  },
  closeButton: {
    padding: 4,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  tiersContainer: {
    gap: 16,
  },
  tierCard: {
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'transparent',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  tierCardSelected: {
    borderColor: '#8B5CF6',
    shadowOpacity: 0.2,
    shadowRadius: 12,
  },
  tierCardFree: {
    opacity: 0.7,
  },
  recommendedBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: '#EF4444',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    zIndex: 10,
  },
  tierHeader: {
    padding: 24,
    alignItems: 'center',
  },
  priceContainer: {
    alignItems: 'center',
    marginTop: 8,
  },
  tierFeatures: {
    padding: 20,
    gap: 12,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  featureText: {
    flex: 1,
  },
  selectedIndicator: {
    position: 'absolute',
    top: 12,
    left: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoSection: {
    marginTop: 24,
    gap: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoText: {
    flex: 1,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
    borderTopWidth: 1,
    gap: 12,
  },
  upgradeButton: {
    width: '100%',
  },
  maybeLaterButton: {
    alignItems: 'center',
    paddingVertical: 8,
  },
});

