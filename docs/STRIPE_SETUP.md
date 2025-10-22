# Stripe Setup Guide

Complete guide for configuring Stripe integration with Forked's monetization system.

## Prerequisites

- Stripe account (test mode for development, live mode for production)
- Supabase project with Edge Functions enabled
- Access to project environment variables

## Step 1: Create Stripe Products & Prices

### 1.1 Create Products

In Stripe Dashboard → Products:

1. **Plus Product**
   - Name: `Forked Plus`
   - Description: `100 AI recipes and 30 images per month`
   - Create recurring price: $7.99/month

2. **Pro Product**
   - Name: `Forked Pro`
   - Description: `500 AI recipes and unlimited images per month`
   - Create recurring price: $14.99/month

### 1.2 Note Price IDs

After creating, copy the price IDs (format: `price_xxxxx`):
- Plus Price ID: `price_xxxxx`
- Pro Price ID: `price_yyyyy`

## Step 2: Configure Environment Variables

### 2.1 Supabase Edge Function Secrets

Run these commands in your Supabase project:

```bash
# Set Stripe secret key
supabase secrets set STRIPE_SECRET_KEY=sk_test_xxxxx  # Use sk_live_ for production

# Set Stripe webhook secret (get from Step 3)
supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_xxxxx

# Set price IDs
supabase secrets set STRIPE_PLUS_PRICE_ID=price_xxxxx
supabase secrets set STRIPE_PRO_PRICE_ID=price_yyyyy
```

### 2.2 React Native App Environment Variables

Add to `.env` file:

```bash
# Stripe Publishable Key (for client-side)
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_xxxxx  # Use pk_live_ for production

# Stripe Price IDs (for display in UI)
EXPO_PUBLIC_STRIPE_PLUS_PRICE_ID=price_xxxxx
EXPO_PUBLIC_STRIPE_PRO_PRICE_ID=price_yyyyy
```

## Step 3: Deploy Edge Functions

### 3.1 Deploy Functions

```bash
# Deploy stripe-webhook function
supabase functions deploy stripe-webhook --no-verify-jwt

# Deploy create-checkout function
supabase functions deploy create-checkout

# Deploy create-portal function
supabase functions deploy create-portal
```

### 3.2 Get Edge Function URL

The webhook URL will be:
```
https://<your-project-ref>.supabase.co/functions/v1/stripe-webhook
```

## Step 4: Configure Stripe Webhooks

### 4.1 Add Webhook Endpoint

In Stripe Dashboard → Developers → Webhooks:

1. Click "Add endpoint"
2. Enter URL: `https://<your-project-ref>.supabase.co/functions/v1/stripe-webhook`
3. Select events to listen for:
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_succeeded`
   - `invoice.payment_failed`
4. Click "Add endpoint"

### 4.2 Get Webhook Signing Secret

1. Click on the newly created webhook endpoint
2. Copy the "Signing secret" (format: `whsec_xxxxx`)
3. Set it in Supabase secrets (see Step 2.1)

## Step 5: Enable Customer Portal

In Stripe Dashboard → Settings → Customer portal:

1. **Activate Customer Portal**
2. Configure features:
   - ✅ Allow customers to update payment methods
   - ✅ Allow customers to cancel subscriptions
   - ✅ Allow customers to switch plans
   - ❌ Invoice history (optional)
3. Set branding (logo, colors) to match Forked
4. Save settings

## Step 6: Apply Database Migrations

Run migrations in Supabase SQL Editor:

```sql
-- Run migration 020
\i supabase/migrations/020_create_billing_tables.sql

-- Run migration 021
\i supabase/migrations/021_create_billing_functions.sql

-- Verify tables exist
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('user_entitlements', 'usage_logs', 'subscription_history');

-- Verify functions exist
SELECT routine_name FROM information_schema.routines 
WHERE routine_schema = 'public' 
AND routine_name IN ('get_user_current_usage', 'can_user_generate_recipe', 'can_user_generate_image', 'get_tier_config');
```

## Step 7: Test Stripe Integration

### 7.1 Test Webhook

Use Stripe CLI to test webhook locally:

```bash
# Install Stripe CLI
brew install stripe/stripe-cli/stripe

# Login
stripe login

# Forward webhooks to local Edge Function
stripe listen --forward-to https://<your-project-ref>.supabase.co/functions/v1/stripe-webhook

# Trigger test event
stripe trigger customer.subscription.created
```

### 7.2 Test Checkout Flow

1. In app, navigate to Create screen
2. Generate 10 recipes (hit free tier limit)
3. Paywall should appear
4. Click "Get Plus"
5. Should redirect to Stripe Checkout
6. Use test card: `4242 4242 4242 4242`, any future expiry, any CVC
7. Complete checkout
8. Verify entitlement updated in database:

```sql
SELECT * FROM user_entitlements WHERE user_id = '<your-user-id>';
```

### 7.3 Test Customer Portal

1. Navigate to Settings → Account
2. In "Subscription & Billing" section, click "Manage Subscription"
3. Should redirect to Stripe Customer Portal
4. Test canceling subscription
5. Verify entitlement updated to free tier

## Step 8: Enable Monetization

### 8.1 Feature Flags

In `constants/config.ts`:

```typescript
export const BILLING = {
  // ...
  FEATURE_FLAGS: {
    MONETIZATION_ENABLED: true,  // ⬅️ Enable this
    PAYWALL_ENABLED: true,
    STRIPE_ENABLED: true,        // ⬅️ Enable this
  },
};
```

### 8.2 Soft Launch (5% of users)

Add logic to randomly enable for 5% of users:

```typescript
const isInSoftLaunch = (userId: string) => {
  const hash = userId.split('').reduce((a, b) => {
    a = ((a << 5) - a) + b.charCodeAt(0);
    return a & a;
  }, 0);
  return Math.abs(hash % 100) < 5; // 5% of users
};

// In quota check:
if (!BILLING.FEATURE_FLAGS.MONETIZATION_ENABLED && !isInSoftLaunch(userId)) {
  return { allowed: true }; // Skip quota for users not in soft launch
}
```

## Step 9: Monitoring

### 9.1 Set Up Alerts

Configure alerts in Supabase or external monitoring tool:

- Webhook failures > 10 in 1 hour
- Payment failures > 5 in 1 day
- Cancellations > 10 in 1 day
- Quota exceeded events spike (>100 in 1 hour)

### 9.2 Analytics Dashboard

Use queries from `docs/analytics/billing-queries.sql` to create dashboards showing:

- MRR (Monthly Recurring Revenue)
- Conversion rate (free → paid)
- Churn rate
- Average revenue per user (ARPU)
- Quota utilization by tier
- AI costs vs revenue

## Step 10: Go Live

### 10.1 Switch to Production Keys

1. Replace test keys with live keys in Supabase secrets
2. Replace test price IDs with live price IDs
3. Update webhook endpoint to use live mode
4. Test with real credit card (small amount)

### 10.2 Communication

1. Email existing users about new pricing
2. In-app announcement modal on first load
3. Update onboarding to highlight tier benefits
4. Blog post / social media announcement

## Troubleshooting

### Webhook Not Receiving Events

1. Check webhook URL is correct
2. Verify webhook secret matches in Supabase
3. Check Edge Function logs: `supabase functions logs stripe-webhook`
4. Test with Stripe CLI: `stripe trigger`

### Checkout Session Creation Fails

1. Check Supabase Edge Function logs
2. Verify Stripe secret key is set
3. Check price IDs are correct
4. Ensure user exists in database

### Customer Portal Not Working

1. Verify Customer Portal is activated in Stripe
2. Check subscription_id exists in user_entitlements
3. Verify create-portal Edge Function is deployed
4. Check Edge Function logs

### Quota Not Updating After Upgrade

1. Check webhook was received (Edge Function logs)
2. Verify user_entitlements table was updated
3. Check current_period_start/end dates
4. Force refresh billing store in app: `refreshAll(userId)`

## Security Checklist

- ✅ Webhook signature verification enabled
- ✅ Stripe secret keys stored in Supabase secrets (not in code)
- ✅ RLS policies protect user_entitlements table
- ✅ Service role key used only in Edge Functions
- ✅ No hardcoded price IDs or keys in client code
- ✅ HTTPS enforced for all Stripe communication

## Cost Management

Monitor costs weekly:

1. Check Gemini API usage in Google Cloud Console
2. Compare actual costs vs estimates in usage_logs
3. Adjust pricing if revenue/cost ratio < 2.0
4. Consider tier limit adjustments based on usage patterns

## Support

For issues:
- Stripe Documentation: https://stripe.com/docs
- Supabase Edge Functions: https://supabase.com/docs/guides/functions
- Internal: See `docs/runbooks/` for common issues

