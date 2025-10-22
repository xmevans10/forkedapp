/**
 * SubscriptionManager Component
 * Displays subscription details and management options
 */

import React, { useState, useEffect } from 'react';
import { View, TouchableOpacity, StyleSheet, Alert, Linking, ActivityIndicator } from 'react-native';
import { Card, Text, Button } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import { useBillingStore } from '@stores';
import { createStripeCustomerPortal } from '@services/billing';
import type { UserEntitlement, SubscriptionTier } from '@types/billing';

interface SubscriptionManagerProps {
  userId: string;
}

const TIER_DISPLAY_NAMES: Record<SubscriptionTier, string> = {
  free: 'Free',
  plus: 'Plus',
  pro: 'Pro',
};

const TIER_COLORS: Record<SubscriptionTier, string> = {
  free: '#6B7280',
  plus: '#8B5CF6',
  pro: '#F59E0B',
};

export function SubscriptionManager({ userId }: SubscriptionManagerProps) {
  const { colors } = useTheme();
  const { entitlement, loading, fetchEntitlement } = useBillingStore();
  const [managingSubscription, setManagingSubscription] = useState(false);

  useEffect(() => {
    fetchEntitlement(userId);
  }, [userId]);

  const handleManageSubscription = async () => {
    if (!entitlement || entitlement.tier === 'free') {
      Alert.alert(
        'No Active Subscription',
        'You are currently on the free tier. Upgrade to Plus or Pro to access subscription management.',
        [{ text: 'OK' }]
      );
      return;
    }

    setManagingSubscription(true);
    try {
      const { url, error } = await createStripeCustomerPortal(userId, 'app://settings/account');

      if (error || !url) {
        Alert.alert(
          'Error',
          'Unable to open subscription management. Please try again later.',
          [{ text: 'OK' }]
        );
        return;
      }

      // Open Stripe Customer Portal
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert('Error', 'Unable to open subscription management portal.', [{ text: 'OK' }]);
      }
    } catch (error) {
      console.error('[SubscriptionManager] Error opening portal:', error);
      Alert.alert('Error', 'An unexpected error occurred. Please try again.', [{ text: 'OK' }]);
    } finally {
      setManagingSubscription(false);
    }
  };

  const handleCancelSubscription = () => {
    Alert.alert(
      'Cancel Subscription',
      'To cancel your subscription, please use the "Manage Subscription" button to access the Stripe portal where you can cancel or update your subscription.',
      [{ text: 'OK' }]
    );
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      month: 'long', 
      day: 'numeric', 
      year: 'numeric' 
    });
  };

  const getStatusColor = (status: string | null) => {
    switch (status) {
      case 'active':
        return '#10B981';
      case 'trialing':
        return '#3B82F6';
      case 'past_due':
        return '#F59E0B';
      case 'canceled':
        return '#EF4444';
      default:
        return colors.textSecondary;
    }
  };

  const getStatusText = (status: string | null) => {
    if (!status) return 'Free';
    return status.charAt(0).toUpperCase() + status.slice(1).replace('_', ' ');
  };

  if (loading && !entitlement) {
    return (
      <Card style={styles.card}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text size="sm" style={{ color: colors.textSecondary, marginTop: 12 }}>
            Loading subscription...
          </Text>
        </View>
      </Card>
    );
  }

  if (!entitlement) {
    return (
      <Card style={styles.card}>
        <Text size="sm" style={{ color: colors.textSecondary }}>
          Unable to load subscription information.
        </Text>
      </Card>
    );
  }

  const tierColor = TIER_COLORS[entitlement.tier];
  const isFree = entitlement.tier === 'free';

  return (
    <Card style={styles.card}>
      {/* Current Tier */}
      <View style={styles.section}>
        <Text size="sm" weight="semibold" style={{ color: colors.textSecondary, marginBottom: 8 }}>
          Current Plan
        </Text>
        <View style={styles.tierRow}>
          <View style={[styles.tierBadge, { backgroundColor: tierColor }]}>
            <Text size="lg" weight="bold" style={{ color: '#FFFFFF' }}>
              {TIER_DISPLAY_NAMES[entitlement.tier]}
            </Text>
          </View>
          {entitlement.subscription_status && (
            <View style={styles.statusBadge}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: getStatusColor(entitlement.subscription_status) },
                ]}
              />
              <Text size="xs" style={{ color: colors.textSecondary }}>
                {getStatusText(entitlement.subscription_status)}
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* Subscription Details */}
      {!isFree && (
        <>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.section}>
            <View style={styles.detailRow}>
              <View style={styles.detailLabel}>
                <Ionicons name="calendar-outline" size={18} color={colors.textSecondary} />
                <Text size="sm" style={{ color: colors.textSecondary }}>
                  Current Period
                </Text>
              </View>
              <Text size="sm" weight="medium">
                {formatDate(entitlement.current_period_start)} -{' '}
                {formatDate(entitlement.current_period_end)}
              </Text>
            </View>

            {entitlement.cancel_at_period_end && (
              <View style={[styles.warningBox, { backgroundColor: '#FEF3C7' }]}>
                <Ionicons name="warning" size={18} color="#F59E0B" />
                <Text size="sm" style={{ color: '#92400E', flex: 1 }}>
                  Your subscription will be canceled at the end of the current period.
                </Text>
              </View>
            )}
          </View>
        </>
      )}

      {/* Quotas */}
      <View style={[styles.divider, { backgroundColor: colors.border }]} />
      <View style={styles.section}>
        <Text size="sm" weight="semibold" style={{ color: colors.textSecondary, marginBottom: 12 }}>
          Your Limits
        </Text>
        <View style={styles.quotaRow}>
          <View style={styles.quotaItem}>
            <Ionicons name="restaurant" size={20} color={colors.primary} />
            <Text size="sm" style={{ color: colors.textSecondary }}>
              Recipes/month
            </Text>
            <Text size="lg" weight="bold">
              {entitlement.recipes_quota}
            </Text>
          </View>
          <View style={styles.quotaItem}>
            <Ionicons name="image" size={20} color={colors.primary} />
            <Text size="sm" style={{ color: colors.textSecondary }}>
              Images/month
            </Text>
            <Text size="lg" weight="bold">
              {entitlement.unlimited_images ? '∞' : entitlement.images_quota}
            </Text>
          </View>
        </View>
      </View>

      {/* Actions */}
      {!isFree && (
        <>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.section}>
            <Button
              onPress={handleManageSubscription}
              variant="secondary"
              size="md"
              loading={managingSubscription}
              style={styles.button}
            >
              <Ionicons name="card-outline" size={18} color={colors.text} />
              <Text size="sm" weight="semibold" style={{ color: colors.text, marginLeft: 8 }}>
                Manage Subscription
              </Text>
            </Button>
            <TouchableOpacity onPress={handleCancelSubscription} style={styles.cancelButton}>
              <Text size="sm" style={{ color: '#EF4444' }}>
                Cancel Subscription
              </Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* Info Footer */}
      <View style={[styles.divider, { backgroundColor: colors.border }]} />
      <View style={styles.footer}>
        <Ionicons name="information-circle-outline" size={16} color={colors.textSecondary} />
        <Text size="xs" style={{ color: colors.textSecondary, flex: 1 }}>
          {isFree
            ? 'Upgrade to Plus or Pro to unlock more recipes and features.'
            : 'Manage your payment method, view billing history, and update your subscription in the Stripe portal.'}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 0,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  section: {
    padding: 16,
  },
  tierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  tierBadge: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  divider: {
    height: 1,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  detailLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  quotaRow: {
    flexDirection: 'row',
    gap: 12,
  },
  quotaItem: {
    flex: 1,
    alignItems: 'center',
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    gap: 4,
  },
  button: {
    width: '100%',
    marginBottom: 12,
  },
  cancelButton: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 16,
  },
});

