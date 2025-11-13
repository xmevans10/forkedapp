# Unlimited Plan Testing Checklist

## Pre-Flight Setup
- [ ] Run migration: `supabase db reset --linked`
- [ ] Execute seed: `psql "$(supabase db url --linked)" -f supabase/seeds/entitlements_seed.sql`
- [ ] Verify Superwall dashboard has `unlimited_monthly` product at $29.99
- [ ] Confirm Superwall placement `upgrade_unlimited` exists

## Unit Tests
### Edge Functions
- [ ] `check_and_consume_usage` returns `ok: true` for unlimited tier (no quota check)
- [ ] `check_and_consume_usage` returns extended payload with remaining counts
- [ ] `get_usage_status` returns correct data for all tiers
- [ ] `validateSubscriptionForFeature` allows unlimited tier for all features
- [ ] Text generation returns quota payload in success response
- [ ] Image generation returns quota payload in success response

### Client Services
- [ ] `getUsageStatus()` calls RPC and maps response correctly
- [ ] `mapEdgeQuotaToUsage()` transforms edge responses to UI format
- [ ] `useQuotaState` hook loads usage data and tracks views

### UI Components
- [ ] `UsageIndicator` shows "Unlimited" for unlimited tier
- [ ] `UsageIndicator` shows "X of Y left" for metered tiers
- [ ] `UsageIndicator` hides period end for unlimited users

## Integration Tests
### Database Layer
- [ ] Unlimited tier users bypass quota checks in RPC
- [ ] Usage logging still occurs for analytics (even for unlimited)
- [ ] `get_usage_status` returns unlimited flags correctly

### Edge Function Flow
- [ ] Unlimited user: generate → success (no quota error)
- [ ] Pro user: generate until quota → 402 `quota_exhausted`
- [ ] Free user: generate until quota → 402 `quota_exhausted`
- [ ] Pro-only feature request from Free user → 402 `pro_subscription_required`

### Client Flow
- [ ] Unlimited user sees "Unlimited" indicator, no upgrade prompts
- [ ] Metered user sees usage counts, upgrade prompts when low
- [ ] Quota exhaustion triggers Superwall placement `upgrade_unlimited`
- [ ] Generation success updates usage indicator live

### Analytics
- [ ] `usage_status_viewed` emitted when usage loads
- [ ] `paywall_shown_unlimited` on quota exhaustion
- [ ] `generation_blocked_quota` on 402 responses
- [ ] `generation_succeeded_with_quota` on successful generations

## End-to-End Manual Testing
### Test User Flows

#### Unlimited User (test-unlimited@fyp.app)
1. [ ] Login succeeds
2. [ ] Create screen shows "Unlimited plan" indicator
3. [ ] Generate unlimited recipes - no quota errors
4. [ ] Generate unlimited images - no quota errors
5. [ ] Settings show "Unlimited plan" with no upgrade prompts
6. [ ] Analytics show tier: "unlimited"

#### Pro User (test-pro@fyp.app)
1. [ ] Login succeeds
2. [ ] Create screen shows "Pro plan" with usage counts
3. [ ] Generate 200 recipes successfully
4. [ ] 201st recipe triggers Superwall
5. [ ] Superwall shows unlimited upgrade option
6. [ ] Analytics show tier: "pro" and usage tracking

#### Free User (test-free@fyp.app)
1. [ ] Login succeeds
2. [ ] Create screen shows "Free plan" with 10/10 recipes, 3/3 images
3. [ ] Generate 10 recipes → 11th triggers Superwall
4. [ ] Generate 3 images → 4th triggers Superwall
5. [ ] Pro-only features show paywall immediately
6. [ ] Analytics show tier: "free"

### Error Scenarios
- [ ] Network failure during generation doesn't break usage UI
- [ ] Invalid quota responses handled gracefully
- [ ] Superwall placement fallback works if unavailable

### Performance
- [ ] Usage indicator loads within 2 seconds
- [ ] Generation with quota update completes within 10 seconds
- [ ] No excessive RPC calls on UI re-renders

## Regression Testing
- [ ] Existing Pro users still work (backwards compatibility)
- [ ] Trial users have Pro access during trial period
- [ ] Plus tier limits work correctly (50 recipes, 20 images)
- [ ] Rate limiting still functions (429 responses)
- [ ] Non-subscription errors still work (500 responses)

## Success Criteria
- ✅ All unit tests pass
- ✅ Unlimited users experience no quota blocks
- ✅ Metered users see accurate usage and get paywall at limits
- ✅ Superwall integration works for unlimited upgrades
- ✅ Analytics capture all key events
- ✅ No breaking changes to existing functionality

