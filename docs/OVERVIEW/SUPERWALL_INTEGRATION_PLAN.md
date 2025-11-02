# Custom Paywall & Stripe Integration Plan – Phase 1

**Status**: 🚧 Planned  
**Focus**: In-app paywall modal + Stripe subscriptions (`$9.99/month`)  
**Key Touchpoints**: `app/_layout.tsx`, `components/paywall/PaywallModal.tsx`, `contexts/PaywallProvider.tsx`, `services/{billing,subscriptionState,userQuota}.ts`, `stores/authStore.ts`

> Note: This document supersedes the earlier Superwall concept. All implementation guidance now targets a homegrown paywall experience backed by Stripe.

---

## 1. Objectives & Scope
- Launch **Forked Pro** with a single recurring plan: **$9.99/month**.
- Replace third-party paywall tooling with a custom modal experience that feels native to Forked.
- Support secure purchase flows using Stripe Checkout/PaymentSheet triggered from the modal CTA.
- Track subscription status in Supabase and expose a client-side `isPro` flag to gate premium features.
- Enforce free-tier recipe limits (3/day) while giving Pro members unlimited access.

Defers: annual pricing, gifting, Apple/Google in-app purchases, and web checkout.

---

## 2. Prerequisites
- **Stripe setup**
  - Create product “Forked Pro” with recurring price `$9.99` billed monthly.
  - Enable customer portal (optional but recommended) and configure success/cancel URLs (deep link capable).
  - Generate restricted API keys for backend (Supabase Edge Function) and publishable key for the app.
- **Supabase**
  - Apply `supabase/migrations/20251102000001_create_subscriptions_table.sql`.
  - Configure Edge Function `stripe-checkout` (new) with the Stripe secret key, Fireproof by storing as Supabase secret.
  - Set up Stripe webhook → Supabase Edge Function `stripe-webhook` to upsert subscription records.
- **Env management**
  - Add to `app.config.ts` → `extra.stripe.publishableKey`, `extra.stripe.returnUrl`, plus `extra.paywall.freeRecipeLimit`.
  - Update CI/preview secrets accordingly.
- **Expo/React Native dependencies**
  - `expo install @stripe/stripe-react-native` (requires Expo SDK ≥ 49; verify current version).
  - `@react-native-async-storage/async-storage` already present for quota tracking.

---

## 3. Architecture Overview
1. **Paywall Presentation**
   - `PaywallProvider` (context) manages modal visibility and pending actions.
   - `PaywallModal` renders upgrade UI and calls `startProCheckout`.
2. **Checkout Flow**
   - `startProCheckout` (in `services/billing.ts`) calls Supabase Edge Function `stripe-checkout` to create a Stripe Checkout Session and retrieves a hosted URL or PaymentSheet config.
   - App opens the URL with `Linking.openURL` (or `Stripe.presentPaymentSheet` if using PaymentSheet).
3. **Post-Purchase**
   - Stripe calls webhook → Edge Function updates `subscriptions` table.
   - Client polls/receives update via `syncSubscriptionStatus` on next app foreground or webhook-triggered push.
   - `unlockPremiumQuota` clears local quota, `useAuthStore.updateSubscriptionStatus` flips `isPro`.
4. **Quota Enforcement**
   - `checkRecipeQuota` gate in `services/userQuota.ts`.
   - If limit hit, trigger `PaywallProvider.openPaywall` before recipe generation API call.

---

## 4. UX & Product Decisions
- **Paywall entry points**
  - Hard gate after 3rd recipe within 24 hours (`recipe_limit_hit` reason).
  - Optional soft gate for premium-only features (meal plans, grocery export) using `feature_locked`.
- **Modal content**
  - Product value stack (unlimited recipes, faster queue, premium planning).
  - Pricing row ($9.99/month) and CTA “Upgrade to Pro”.
  - FAQ / support link routed to `app/settings/support.tsx`.
- **Failure handling**
  - If checkout fails or user cancels, keep modal open and show toast/banner.
  - Provide “Restore access” entry in Settings once customer portal is ready.
- **Localization**
  - Initial release in English; plan for future translation by setting up copy constants.

---

## 5. Client Implementation Steps
1. **Providers**
   - Wrap app tree in `app/_layout.tsx` with `<PaywallProvider>` and mount `<PaywallModal />` near root.
   - Wrap app with `<StripeProvider publishableKey={…} urlScheme="forked">`.
2. **Hooks & Services**
   - `services/billing.ts`
     - Implement `startProCheckout()` to call Supabase function `/functions/v1/stripe-checkout`.
     - Handle success (return deep link), failure (log, telemetry).
   - `services/subscriptionState.ts`
     - Ensure `syncSubscriptionStatus` invoked on auth init/signup and after paywall resume.
   - `services/userQuota.ts`
     - Use `checkRecipeQuota` prior to `generateRecipeWithQuotaCheck`.
3. **Recipe generation gating**
   - Update `services/recipeGeneration.ts:255` to:
     ```ts
     const { openPaywall } = getPaywallManager();
     if (!quota.canGenerate) {
       openPaywall({ reason: 'recipe_limit_hit', onSuccessResume: () => retryGeneration() });
       return;
     }
     ```
   - Add UI indicator in `components/create/AIRecipeForm.tsx` showing remaining recipes for free users.
4. **State sync**
   - Extend `stores/authStore.ts` with `isPro` boolean + expiry, exposed via selectors.
   - Implement `updateSubscriptionStatus(isPro: boolean, expiry?: Date)` used by subscription service.
5. **Navigation/deep link**
   - Handle Stripe return URL (e.g., `forked://paywall-success`) in `app/_layout.tsx` using `Linking.addEventListener`.
   - On success, call `syncSubscriptionStatus` and `resumePendingAction`.

---

## 6. Supabase Edge Functions & Webhooks
- **`stripe-checkout`**
  - Input: authenticated user ID, selected plan (`forked_pro_monthly`).
  - Action: create Stripe Checkout Session with metadata `{ userId }`, success/cancel URLs pointing to deep links.
  - Response: session URL (hosted) or PaymentSheet secrets.
- **`stripe-webhook`**
  - Handle events: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`.
  - Upsert into `subscriptions` table (status, current period end, product id).
  - Optionally enqueue email receipt / analytics event.
- **Security**
  - Verify webhook signatures.
  - Ensure only authenticated users invoke checkout function.

---

## 7. Telemetry & Analytics
- Emit events via `logTelemetry`:
  - `paywall_opened`, `paywall_closed`, `paywall_cta_clicked` with `reason`.
  - `checkout_started`, `checkout_succeeded`, `checkout_failed` with Stripe session id.
  - `subscription_synced` (already in `subscriptionState.ts`).
- Extend analytics dashboards to show free → Pro conversion, daily quota hits, and churn (status changes).

---

## 8. Testing Strategy
- **Unit**
  - Mock `startProCheckout` to ensure paywall flow handles success/failure.
  - Test quota functions (`checkRecipeQuota`, `recordRecipeGeneration`).
- **Integration**
  - Simulate deep link return path ensuring `resumePendingAction` fires.
  - Supabase Edge Function tests for checkout + webhook payloads.
- **Manual QA**
  - Sandbox Stripe customer end-to-end on iOS/Android.
  - Validate quota reset after 24h and after upgrade.
- **Monitoring**
  - Add alert if webhook processing fails or subscription sync telemetry spikes errors.

---

## 9. Rollout Sequence
1. Backend: deploy subscriptions migration, Stripe functions, webhooks.
2. Client: merge paywall provider/modal + quota hooks behind feature flag `paywall_enabled`.
3. Internal testing with Stripe test keys and deep link flow.
4. Beta rollout: enable flag for 5% of users; monitor telemetry & support tickets.
5. Full launch once conversion, stability, and billing reconciliation checks pass.

---

## 10. Future Enhancements
- Add annual pricing tier and trial periods.
- Integrate Stripe Customer Portal link into Settings for self-serve cancellation.
- Implement gifting/referral discounts.
- Consider migrating to native IAP (App Store / Play Billing) if revenue share optimization required.
