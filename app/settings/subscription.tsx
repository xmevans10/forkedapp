import { View, ScrollView, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState, useEffect, useCallback } from 'react';
import { syncSubscriptionStatus, getUserEntitlement, type UserEntitlementRecord } from '@services/subscriptionState';
import * as Linking from 'expo-linking';
import { useSubscriptionStore } from '@stores/subscriptionStore';

export default function SubscriptionSettingsScreen() {
  const { colors } = useTheme();
  const { user } = useAuthStore();
  const { restorePurchases } = useSubscriptionStore();
  const [entitlement, setEntitlement] = useState<UserEntitlementRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const handleBack = () => {
    router.back();
  };

  const fetchSubscriptionDetails = useCallback(async () => {
    if (!user?.id) {
      setEntitlement(null);
      setLoading(false);
      return;
    }

    try {
      const record = await getUserEntitlement(user.id);
      setEntitlement(record);
    } catch (error) {
      console.error('Error fetching subscription details:', error);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  const handleRefreshSubscription = async () => {
    if (!user?.id) return;

    setRefreshing(true);
    try {
      await syncSubscriptionStatus(user.id);
      await fetchSubscriptionDetails(); // Re-fetch the latest data
      Alert.alert('Success', 'Subscription status refreshed.');
    } catch (error) {
      console.error('Error refreshing subscription:', error);
      Alert.alert('Error', 'Failed to refresh subscription status. Please try again.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleManageInAppStore = async () => {
    try {
      const manageUrl = 'https://apps.apple.com/account/subscriptions';
      const canOpen = await Linking.canOpenURL(manageUrl);
      if (!canOpen) {
        Alert.alert('Try Again Later', 'Unable to open the App Store subscriptions page on this device.');
        return;
      }

      await Linking.openURL(manageUrl);
    } catch (error) {
      console.error('Error opening App Store subscriptions:', error);
      Alert.alert('Error', 'Failed to open the App Store subscriptions page. Please try again.');
    }
  };

  const handleRestorePurchases = async () => {
    if (!user?.id) return;
    if (restoring) return;

    setRestoring(true);
    try {
      const restored = await restorePurchases();
      await syncSubscriptionStatus(user.id);
      await fetchSubscriptionDetails();

      if (restored) {
        Alert.alert('Restored', 'Your purchases were restored successfully.');
      } else {
        Alert.alert('No Purchases', 'No active purchases were found to restore.');
      }
    } catch (error) {
      console.error('Error restoring purchases:', error);
      Alert.alert('Error', 'Failed to restore purchases. Please try again.');
    } finally {
      setRestoring(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchSubscriptionDetails();
  }, [fetchSubscriptionDetails]);

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const getBillingStatusColor = (status: string | null) => {
    switch (status) {
      case 'active':
        return colors.success;
      case 'pending':
        return colors.warning;
      case 'delinquent':
        return colors.error;
      default:
        return colors.textSecondary;
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={{ flex: 1 }}>
        {/* Header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16 }}>
          <TouchableOpacity onPress={handleBack} style={{ marginRight: 16 }}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text size="lg" weight="bold" style={{ color: colors.text }}>
            Subscription
          </Text>
        </View>

        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
          <View style={{ paddingHorizontal: 20 }}>
            {/* Current Plan */}
            <View style={{ backgroundColor: colors.backgroundSecondary, borderRadius: 8, padding: 20, marginBottom: 20 }}>
              <Text size="md" weight="bold" style={{ color: colors.text, marginBottom: 16 }}>
                Current Plan
              </Text>

              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                <Text size="sm" style={{ color: colors.textSecondary, marginRight: 8 }}>
                  Plan:
                </Text>
                <Text size="sm" weight="semibold" style={{ color: colors.text }}>
                  {entitlement?.tier === 'pro' ? 'Pro' : 'Free'}
                </Text>
              </View>

              {entitlement?.tier === 'pro' && (
                <>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                    <Text size="sm" style={{ color: colors.textSecondary, marginRight: 8 }}>
                      Status:
                    </Text>
                    <Text
                      size="sm"
                      weight="semibold"
                      style={{ color: getBillingStatusColor(entitlement.billing_status) }}
                    >
                      {entitlement.billing_status || 'Unknown'}
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                    <Text size="sm" style={{ color: colors.textSecondary, marginRight: 8 }}>
                      Subscription:
                    </Text>
                    <Text size="sm" weight="semibold" style={{ color: colors.text }}>
                      {entitlement.subscription_status === 'trialing' ? 'Trial' : 'Active'}
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                    <Text size="sm" style={{ color: colors.textSecondary, marginRight: 8 }}>
                      Renews on:
                    </Text>
                    <Text size="sm" weight="semibold" style={{ color: colors.text }}>
                      {formatDate(entitlement.current_period_end)}
                    </Text>
                  </View>

                  {entitlement.cancel_at_period_end && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                      <Ionicons name="warning" size={16} color={colors.warning} style={{ marginRight: 8 }} />
                      <Text size="sm" style={{ color: colors.warning }}>
                        Will cancel at period end
                      </Text>
                    </View>
                  )}
                </>
              )}

              {entitlement?.tier === 'free' && (
                <Text size="sm" style={{ color: colors.textSecondary }}>
                  Upgrade to Pro for unlimited recipes and images.
                </Text>
              )}
            </View>

            {/* Actions */}
            {entitlement?.tier === 'pro' && (
              <TouchableOpacity
                style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 12 }}
                onPress={handleManageInAppStore}
              >
                <Ionicons name="logo-apple" size={20} color={colors.primary} style={{ marginRight: 12 }} />
                <View style={{ flex: 1 }}>
                  <Text size="sm" weight="bold" style={{ color: colors.primary }}>
                    Manage in App Store
                  </Text>
                  <Text size="xs" style={{ color: colors.textSecondary, marginTop: 2 }}>
                    Update payment method or cancel directly from your Apple ID subscription list
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 12 }}
              onPress={handleRestorePurchases}
              disabled={restoring}
            >
              <Ionicons name="refresh-circle" size={20} color={colors.text} style={{ marginRight: 12 }} />
              <View style={{ flex: 1 }}>
                <Text size="sm" weight="bold" style={{ color: colors.text }}>
                  Restore Purchases
                </Text>
                <Text size="xs" style={{ color: colors.textSecondary, marginTop: 2 }}>
                  Restore your App Store subscription on this device
                </Text>
              </View>
              {restoring ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 20 }}
              onPress={handleRefreshSubscription}
              disabled={refreshing}
            >
              <Ionicons name="refresh" size={20} color={colors.text} style={{ marginRight: 12 }} />
              <View style={{ flex: 1 }}>
                <Text size="sm" weight="bold" style={{ color: colors.text }}>
                  Refresh Subscription
                </Text>
                <Text size="xs" style={{ color: colors.textSecondary, marginTop: 2 }}>
                  Sync latest status from App Store
                </Text>
              </View>
              {refreshing ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
