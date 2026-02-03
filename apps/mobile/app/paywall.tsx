import { useEffect, useMemo, useState } from 'react';
import { Alert, Platform, StyleSheet, Text, View } from 'react-native';
import {
  endConnection,
  finishTransaction,
  getAvailablePurchases,
  getSubscriptions,
  initConnection,
  purchaseErrorListener,
  purchaseUpdatedListener,
  requestSubscription,
  type Purchase,
  type PurchaseError,
  type Subscription,
} from 'react-native-iap';

import { Button } from '@/ui/components/Button';
import { Screen } from '@/ui/components/Screen';
import { validateAppleReceipt } from '@/services/billing';
import { log } from '@/lib/logger';
import { getErrorCode, getErrorMessage } from '@/lib/errors';
import { radius, spacing, typography, useTheme } from '@/ui/theme';
import { getPublicEnv } from '@/config/env';

const FALLBACK_PRO_MONTHLY_SKU = 'XPKMJBQNRWTEAFVSLZGYHUIOCD';

export default function PaywallScreen() {
  const theme = useTheme();
  const proMonthlySku = useMemo(() => {
    const env = getPublicEnv();
    if (env.ok && env.env.iapProMonthlySku) return env.env.iapProMonthlySku;
    return FALLBACK_PRO_MONTHLY_SKU;
  }, []);
  const [isReady, setIsReady] = useState(false);
  const [products, setProducts] = useState<Subscription[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const primaryProduct = useMemo(() => products[0], [products]);
  const displayPrice = useMemo(() => {
    if (!primaryProduct) return '—';
    const maybe = primaryProduct as unknown as { localizedPrice?: unknown; price?: unknown };
    if (typeof maybe.localizedPrice === 'string' && maybe.localizedPrice) return maybe.localizedPrice;
    if (typeof maybe.price === 'string' && maybe.price) return maybe.price;
    return '—';
  }, [primaryProduct]);

  useEffect(() => {
    if (Platform.OS !== 'ios') {
      setError('Subscriptions are only supported on iOS in this MVP build.');
      return;
    }

    let cancelled = false;

    const purchaseUpdateSub = purchaseUpdatedListener(async (purchase: Purchase) => {
      try {
        const receipt = purchase.transactionReceipt;
        if (!receipt) return;

        setBusy(true);
        const result = await validateAppleReceipt(receipt);
        if (!result.success) {
          throw new Error('Receipt validation failed');
        }

        await finishTransaction({ purchase, isConsumable: false });
        Alert.alert('Unlocked', 'Your subscription is active.');
      } catch (e: unknown) {
        log.warn('Purchase validation failed', { message: getErrorMessage(e) });
        Alert.alert('Purchase failed', getErrorMessage(e));
      } finally {
        setBusy(false);
      }
    });

    const purchaseErrorSub = purchaseErrorListener((e: PurchaseError) => {
      if (e.code === 'E_USER_CANCELLED') {
        return;
      }
      setError(e.message || 'Purchase failed');
    });

    (async () => {
      try {
        await initConnection();
        const subs = await getSubscriptions({ skus: [proMonthlySku] });
        if (!cancelled) {
          setProducts(subs);
          setIsReady(true);
        }
      } catch (e: unknown) {
        if (getErrorCode(e) === 'E_IAP_NOT_AVAILABLE') {
          // Expected on simulator.
          if (!cancelled) setError('In-app purchases are not available on simulator. Test on a physical device.');
          return;
        }
        if (!cancelled) setError(getErrorMessage(e, 'Failed to initialize purchases'));
      }
    })();

    return () => {
      cancelled = true;
      purchaseUpdateSub.remove();
      purchaseErrorSub.remove();
      endConnection().catch(() => {});
    };
  }, [proMonthlySku]);

  const onSubscribe = async (productId: string) => {
    if (!isReady || busy) return;
    setBusy(true);
    setError(null);
    try {
      await requestSubscription({ sku: productId });
    } catch (e: unknown) {
      setError(getErrorMessage(e, 'Purchase failed'));
      setBusy(false);
    }
  };

  const onRestore = async () => {
    if (!isReady || busy) return;
    setBusy(true);
    setError(null);
    try {
      const purchases = await getAvailablePurchases();
      const receipt = purchases.find((p) => p.transactionReceipt)?.transactionReceipt;
      if (!receipt) {
        Alert.alert('Nothing to restore', 'No purchases found for this Apple ID.');
        return;
      }

      const result = await validateAppleReceipt(receipt);
      if (!result.success) throw new Error('Receipt validation failed');
      Alert.alert('Restored', 'Your subscription status is refreshed.');
    } catch (e: unknown) {
      setError(getErrorMessage(e, 'Restore failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Text style={[styles.title, { color: theme.text }]}>Upgrade</Text>
      <Text style={[styles.body, { color: theme.textSecondary }]}>
        Unlimited recipes + images. Cancel anytime in Apple ID subscriptions.
      </Text>

      {primaryProduct ? (
        <View style={[styles.card, { borderColor: theme.borderLight, backgroundColor: theme.surface }]}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>{primaryProduct.title || 'Pro Monthly'}</Text>
          <Text style={[styles.cardBody, { color: theme.textSecondary }]}>{primaryProduct.description}</Text>
          <Text style={[styles.price, { color: theme.text }]}>{displayPrice}</Text>
          <Button
            title={busy ? 'Processing…' : 'Subscribe'}
            onPress={() => onSubscribe(primaryProduct.productId)}
            disabled={busy}
          />
          <Button title="Restore purchases" onPress={onRestore} disabled={busy} variant="secondary" />
        </View>
      ) : (
        <Text style={[styles.body, { color: theme.textSecondary }]}>
          {error ? error : Platform.OS === 'ios' ? 'Loading products…' : 'iOS only.'}
        </Text>
      )}

      {error ? <Text style={[styles.error, { color: theme.error }]}>{error}</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    ...typography.title,
  },
  body: {
    ...typography.body,
  },
  card: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  cardTitle: {
    ...typography.bodyStrong,
  },
  cardBody: {
    ...typography.body,
  },
  price: {
    fontSize: 20,
    fontWeight: '800',
  },
  error: {
    marginTop: spacing.xs,
    fontWeight: '700',
  },
});
