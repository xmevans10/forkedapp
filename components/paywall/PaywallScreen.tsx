import React, { useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  Pressable,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  useColorScheme,
  useWindowDimensions,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useSubscriptionStore, PRODUCT_IDS } from '@stores/subscriptionStore';
import { logTelemetry } from '@utils/telemetry';
import { useAuthStore } from '@stores/authStore';
import { fontFamily } from '@constants/typography';

const recipeCardImage = require('../../assets/recipe-card-paywall.png');

export function PaywallScreen() {
  const colorScheme = useColorScheme();
  const { width } = useWindowDimensions();
  const { user, isPro } = useAuthStore();
  const {
    products,
    isLoadingProducts,
    isPurchasing,
    purchaseError,
    purchaseProduct,
    initialize,
    isInitialized,
  } = useSubscriptionStore();

  const wasPurchasingRef = useRef(false);

  useEffect(() => {
    if (!isInitialized) {
      initialize();
    }

    logTelemetry('paywall_viewed', { user_id: user?.id });
  }, [initialize, isInitialized, user?.id]);

  useEffect(() => {
    if (isPurchasing) {
      wasPurchasingRef.current = true;
      return;
    }

    if (wasPurchasingRef.current && !isPurchasing) {
      wasPurchasingRef.current = false;

      if (isPro) {
        logTelemetry('paywall_purchase_completed', { user_id: user?.id });
        router.back();
      }
    }
  }, [isPro, isPurchasing, user?.id]);

  const monthlyProduct = useMemo(
    () => products.find(product => product.productId === PRODUCT_IDS.PRO_MONTHLY),
    [products]
  );

  // In dev mode, allow the button to work for testing even without IAP
  const isDevMode = __DEV__;
  const isButtonDisabled = isDevMode 
    ? isPurchasing 
    : (!monthlyProduct || isLoadingProducts || isPurchasing || !isInitialized);
  const errorMessage = purchaseError ? 'Purchase failed. Please try again.' : null;

  const handlePurchase = async () => {
    if (isButtonDisabled) return;

    // In dev mode, simulate a successful purchase
    if (isDevMode) {
      logTelemetry('paywall_purchase_initiated_dev', {
        product_id: PRODUCT_IDS.PRO_MONTHLY,
        user_id: user?.id,
      });
      
      // Simulate purchase by updating subscription status
      await useAuthStore.getState().updateSubscriptionStatus(true, undefined, false);
      logTelemetry('paywall_purchase_completed_dev', { user_id: user?.id });
      router.back();
      return;
    }

    const success = await purchaseProduct(PRODUCT_IDS.PRO_MONTHLY);
    if (success) {
      logTelemetry('paywall_purchase_initiated', {
        product_id: PRODUCT_IDS.PRO_MONTHLY,
        user_id: user?.id,
      });
    }
  };

  const handleClose = () => {
    logTelemetry('paywall_dismissed', { user_id: user?.id });
    router.back();
  };

  const isDark = colorScheme === 'dark';
  const colors = {
    background: isDark ? '#0E0D0B' : '#F7F2E7',
    textPrimary: isDark ? '#F2EEDF' : '#0B4D2B',
    textSecondary: isDark ? '#C7C0B3' : '#6B6B5E',
    cardBackground: isDark ? '#1C1A16' : '#FFFFFF',
    accent: '#0B4D2B',
    border: isDark ? '#2B2721' : '#E7E0D2',
  };

  const cardWidth = Math.min(width - 48, 360);
  const cardHeight = Math.round(cardWidth * 1.2);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={handleClose}
            style={styles.backButton}
          >
            <Ionicons name="chevron-back" size={28} color={colors.textPrimary} />
          </Pressable>
          <Text style={[styles.logoText, { color: colors.textPrimary }]}>forked</Text>
        </View>

        <Text style={[styles.title, { color: colors.textPrimary }]}>
          upgrade to forked pro to{'\n'}unlock more recipes
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>like this one</Text>

        <View style={[styles.card, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
          <View style={[styles.imageWrapper, { width: cardWidth, height: cardHeight }]}>
            <Image
              source={recipeCardImage}
              style={styles.cardImage}
              contentFit="cover"
              transition={200}
            />
            <View
              style={[
                styles.namePill,
                { borderColor: colors.border, backgroundColor: colors.cardBackground },
              ]}
            >
              <Text style={[styles.namePillText, { color: colors.textSecondary }]}>
                Emma Thompson
              </Text>
            </View>
          </View>
          <View style={styles.cardContent}>
            <Text style={[styles.recipeTitle, { color: colors.textPrimary }]}>
              grilled lamb chops with rosemary-garlic marinade and lemon-herb gremolata
            </Text>
            <View style={styles.metaRow}>
              <Ionicons
                name="time-outline"
                size={16}
                color={colors.textSecondary}
                style={styles.metaIcon}
              />
              <Text style={[styles.metaText, { color: colors.textSecondary }]}>35m</Text>
              <Ionicons
                name="restaurant-outline"
                size={16}
                color={colors.textSecondary}
                style={styles.metaIcon}
              />
              <Text style={[styles.metaText, { color: colors.textSecondary }]}>4</Text>
            </View>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Upgrade subscription"
          onPress={handlePurchase}
          disabled={isButtonDisabled}
          style={({ pressed }) => [
            styles.purchaseButton,
            { backgroundColor: colors.accent },
            (pressed || isButtonDisabled) && styles.purchaseButtonPressed,
          ]}
        >
          {isPurchasing || (!isDevMode && isLoadingProducts) ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.purchaseButtonText}>
              {isDevMode ? 'upgrade (dev)' : 'upgrade'}
            </Text>
          )}
        </Pressable>

        {errorMessage ? (
          <Text style={[styles.errorText, { color: colors.textSecondary }]}>
            {errorMessage}
          </Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingBottom: 32,
  },
  header: {
    width: '100%',
    alignItems: 'center',
    marginBottom: 12,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
  },
  logoText: {
    fontFamily: fontFamily.bold,
    fontSize: 24,
    marginTop: -12,
    fontStyle: 'italic',
  },
  title: {
    fontFamily: fontFamily.bold,
    fontSize: 28,
    textAlign: 'center',
    lineHeight: 34,
    marginTop: 8,
  },
  subtitle: {
    fontFamily: fontFamily.regular,
    fontSize: 16,
    marginTop: 6,
    marginBottom: 18,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    marginBottom: 24,
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  imageWrapper: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  namePill: {
    position: 'absolute',
    top: 12,
    left: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
  },
  namePillText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
  },
  cardContent: {
    paddingTop: 14,
    paddingHorizontal: 6,
  },
  recipeTitle: {
    fontFamily: fontFamily.bold,
    fontSize: 16,
    lineHeight: 22,
    marginBottom: 10,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaIcon: {
    marginRight: 6,
  },
  metaText: {
    fontFamily: fontFamily.medium,
    fontSize: 14,
    marginRight: 6,
  },
  purchaseButton: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 999,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  purchaseButtonPressed: {
    opacity: 0.7,
  },
  purchaseButtonText: {
    fontFamily: fontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
    textTransform: 'lowercase',
  },
  errorText: {
    marginTop: 12,
    fontFamily: fontFamily.medium,
    fontSize: 13,
    textAlign: 'center',
  },
});
