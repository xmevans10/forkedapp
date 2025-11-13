# Superwall Unlimited Plan Setup

## Overview
Configure Superwall to offer the Unlimited plan at $29.99/month when users hit quota limits or try Pro features without entitlement.

## Dashboard Setup Steps

### 1. Create Product
- Navigate to Products in Superwall Dashboard
- Create new product:
  - **Name**: Unlimited Monthly
  - **Identifier**: `unlimited_monthly`
  - **Price**: $29.99 USD/month
  - **Description**: Unlimited recipe and image generation
  - **Apple Product ID**: `unlimited_monthly` (configure in App Store Connect)
  - **Google Product ID**: `unlimited_monthly` (configure in Google Play Console)

### 2. Create Placement
- Navigate to Placements in Superwall Dashboard
- Create new placement:
  - **Name**: Upgrade to Unlimited
  - **Identifier**: `upgrade_unlimited`
  - **Description**: Shown when users hit quota limits or try premium features

### 3. Configure Paywall
- Associate the `unlimited_monthly` product with the `upgrade_unlimited` placement
- Design paywall with:
  - Title: "Unlock Unlimited Generation"
  - Subtitle: "Generate unlimited recipes and images for just $29.99/month"
  - Features list:
    - Unlimited recipe generation
    - Unlimited image generation
    - Priority processing
    - No monthly limits

### 4. Test Configuration
- Use Superwall's test mode to verify the placement triggers correctly
- Test with sandbox Apple/Google payments

## Client Integration

The client code already supports dynamic placements. When quota exhaustion occurs:

```typescript
// In app/(tabs)/create.tsx
if (errorResponse.error === 'quota_exhausted' || errorResponse.error === 'pro_subscription_required') {
  await registerPlacement({ placement: 'upgrade_unlimited' });
}
```

## Pricing Strategy

- **Positioning**: Unlimited as the premium tier vs Pro's metered limits
- **Migration**: Existing Pro users may be grandfathered or upsold to Unlimited
- **A/B Testing**: Consider testing different price points ($24.99, $29.99, $34.99)

## Analytics

Track conversion from paywall impressions to purchases:
- `paywall_shown_unlimited`
- `upgrade_clicked_unlimited`
- `purchase_completed_unlimited`

## Rollout Checklist

- [ ] Product created in Superwall dashboard
- [ ] Placement configured with unlimited product
- [ ] Paywall design approved
- [ ] Apple App Store product configured
- [ ] Google Play Store product configured
- [ ] Test purchases working in sandbox
- [ ] Client code updated to use `upgrade_unlimited` placement
- [ ] Analytics events added
- [ ] QA testing completed
- [ ] Production deployment approved

