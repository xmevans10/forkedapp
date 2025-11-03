# Superwall + Stripe Integration Plan (React Native / Expo)

Copy-paste friendly end-to-end checklist with Expo setup, dashboard steps, and QA. Works for **Expo-managed** workflow.

---

## 0) Prereqs

- Node 18+, Xcode (latest), Android Studio (if Android)
- Expo SDK 53+ (recommended)
- A **Superwall** account (dashboard access)
- A **Stripe** account (test mode OK)
- **Important**: Use a Dev Build (NOT Expo Go) for Superwall/Stripe native modules.

---

## 1) Setup Completed

✅ Installed `expo-superwall` package
✅ Extended `app.config.ts` with Superwall and Stripe configuration keys
✅ App scheme is set to `forked://` for deep linking

---

## 2) Environment Configuration

Add these to your `.env.local` or CI/CD secrets:

```bash
EXPO_PUBLIC_SUPERWALL_API_KEY_IOS=<your-ios-public-key>
EXPO_PUBLIC_SUPERWALL_API_KEY_ANDROID=<your-android-public-key>
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=<your-stripe-publishable-key>
STRIPE_SECRET_KEY=<your-stripe-secret-key>
STRIPE_WEBHOOK_SECRET=<your-webhook-signing-secret>
```

---

## 3) Root Provider Setup

✅ Wrapped app with `SuperwallProvider` in `app/_layout.tsx`
✅ Created `SuperwallIdentityBridge` component that:
  - Calls `identify(userId)` after login
  - Calls `reset()` on logout
  - Syncs subscription status after paywall success

---

## 4) Superwall Dashboard Configuration

1. **Create App** (iOS & Android)
   - Copy Public API Keys for both platforms
   - Add to environment variables (see section 2)

2. **Create Products**
   - Either import from Stripe, or create Superwall products
   - Link to Stripe prices for Web Checkout

3. **Create Paywall**
   - Use a template or build custom UI in Superwall dashboard
   - Design with upgrade messaging, pricing, feature list

4. **Create Campaign**
   - Set Audience (who should see the paywall)
   - Set Placement: `upgrade_pro`
   - Attach Paywall from step 3
   - Link to Stripe Products/Prices

5. **Configure Stripe Web Checkout** (in Superwall Integrations)
   - Connect Stripe test keys
   - Link Stripe products to paywall
   - Return URL: `forked://paywall-success`

---

## 5) Client-Side Paywall Triggers

### Recipe Generation (Free User Limit)

Location: `app/(tabs)/create.tsx`

When a free user hits their daily recipe limit (default: 3), the app:
1. Calls `checkRecipeQuota(userId)`
2. Detects `quota_exceeded`
3. Triggers `registerPlacement({ placement: 'upgrade_pro' })`
4. Superwall presents the paywall based on your Campaign configuration

### Settings Upgrade Button

Location: `app/settings/index.tsx`

Free users see an "Upgrade to Pro" button that triggers the same `upgrade_pro` placement.

---

## 6) Entitlement Source of Truth (Webhooks)

### Stripe Webhook Handler

Location: `supabase/functions/stripe-webhook/index.ts`

Processes these events:
- `customer.subscription.created` → Set user as Pro
- `customer.subscription.updated` → Update Pro status
- `customer.subscription.deleted` → Downgrade to free
- `invoice.payment_succeeded` → Log renewal
- `invoice.payment_failed` → Mark past_due

### Client Entitlement Sync

The app automatically syncs subscription status:
1. On app launch (`stores/authStore.ts` initialization)
2. After sign-in (via `onAuthStateChange` listener)
3. After paywall success (via `SuperwallIdentityBridge`)

---

## 7) Build & Deploy

### Build Dev Build (First Time)

```bash
npx expo prebuild              # Generates ios/ android/ directories
npx expo run:ios               # iOS Simulator
# OR
npx expo run:android           # Android Emulator
```

### Standard Dev Loop

```bash
npx expo start --ios           # Bundle with Expo CLI
# Then use the dev build app to load the bundle
```

---

## 8) QA & Testing Checklist

- [ ] **Dev build installed** (NOT Expo Go)
- [ ] **Superwall SDK initialized** with correct public API keys
- [ ] **Placement names** match between code and Superwall dashboard
- [ ] **Campaign exists** and is linked to Paywall + Products
- [ ] **Free user quota check** triggers paywall when limit exceeded
  - [ ] Create 3 recipes as free user
  - [ ] Attempt 4th recipe
  - [ ] Superwall paywall appears with `upgrade_pro` placement
- [ ] **Upgrade button** in Settings triggers paywall
- [ ] **Stripe checkout** completes in test mode
  - Use test card: `4242 4242 4242 4242` (expiry: any future date, CVC: any 3 digits)
- [ ] **Deep link return** works (`forked://paywall-success`)
- [ ] **User becomes Pro** after checkout (check `authStore.isPro`)
- [ ] **Entitlement persists** after app restart and relogin
- [ ] **Webhook receives** `checkout.session.completed` event
- [ ] **Subscription status synced** to database after purchase
- [ ] **Quota reset** for user after upgrade (free limit no longer applies)

---

## 9) Monitoring & Analytics

### Telemetry Events

Key events logged:
- `superwall_user_identified` - User logged in
- `superwall_user_reset` - User logged out
- `paywall_presented` - Paywall shown (placement name included)
- `paywall_dismissed` - User dismissed paywall
- `paywall_gate_triggered` - Free user hit quota limit
- `recipe_quota_exhausted` - Paywall triggered for quota
- `upgrade_flow_dismissed` - User cancelled upgrade

### Webhook Logs

Monitor in Superwall Dashboard:
- Check for successful Stripe event deliveries
- Verify entitlement updates in Supabase logs

---

## 10) Troubleshooting

| Issue | Fix |
|-------|-----|
| **Paywall doesn't appear** | Check Placement name matches dashboard. Verify Campaign is active & linked to Paywall. Confirm Superwall API keys in config. |
| **Deep link doesn't work** | Confirm scheme `forked://` is in `app.config.ts` and matches Stripe redirect URL. Restart dev build. |
| **User doesn't become Pro after checkout** | Verify Stripe webhook is receiving events. Check `stripe-webhook` function logs. Ensure `user_id` is in subscription metadata. |
| **Subscription not syncing** | Check `subscriptionState.ts` service. Verify `subscriptions` table exists in Supabase. Check auth store logs. |
| **Quota not resetting after upgrade** | Confirm `updateSubscriptionStatus` is called in auth store after webhook succeeds. Check `unlockPremiumQuota` in `userQuota.ts`. |

---

## 11) Legacy Code Cleanup

✅ Removed `contexts/PaywallProvider.tsx`
✅ Removed `components/paywall/PaywallModal.tsx`
✅ Removed `services/billing.startProCheckout()` 
✅ Removed deep link `paywall-success` handler (Superwall handles this now)
✅ Removed legacy paywall telemetry strings

Note: Old Edge Functions (`create-checkout`, `create-portal`) can be deleted if not used elsewhere.

---

## 12) Next Steps

1. Set Superwall and Stripe API keys in environment
2. Build Dev Build: `npx expo prebuild && npx expo run:ios`
3. Configure Superwall dashboard (sections 4)
4. Run QA checklist (section 8)
5. Deploy to staging for beta testing
6. Monitor webhook logs and analytics

You're now using Superwall + Stripe Web Checkout with durable entitlements and clean analytics. 🎉
