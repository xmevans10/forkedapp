# Paywall Removal Context - Manual Upgrade Triggers

## Objective
Remove ALL manual upgrade buttons and triggers. The paywall should ONLY appear automatically when a user attempts to generate a recipe and hits their quota limit.

## Current Architecture

### Paywall Implementation
- **Paywall Screen**: `components/paywall/PaywallScreen.tsx` - Custom React Native component using `react-native-iap`
- **Route**: `/paywall` (defined in `app/paywall.tsx`)
- **IAP Store**: `stores/subscriptionStore.ts` - Manages Apple IAP connection, products, purchases
- **Product ID**: `com.forkedapp.app.pro.monthly` (defined in `stores/subscriptionStore.ts`)

### Current Paywall Triggers

#### ✅ KEEP - Automatic Trigger (Quota Exceeded)
**File**: `hooks/useRecipeGenerationFlow.ts` (lines 79-89)
- When recipe generation fails with `quota-exceeded` error code
- Automatically navigates to `/paywall`
- This is the ONLY trigger that should remain

```typescript
// Check if error is quota-related and show paywall
if (error && typeof error === 'object' && 'code' in error) {
  const err = error as any;
  if (err.code === 'quota-exceeded' && user) {
    log.debug('[useRecipeGenerationFlow] Quota exceeded - navigating to paywall');
    logTelemetry('recipe_quota_exhausted', { user_id: user.id });
    
    // Navigate to paywall screen
    router.push('/paywall');
    return;
  }
}
```

#### ❌ REMOVE - Manual Upgrade Triggers

1. **Profile Screen Upgrade Button**
   - **File**: `app/(tabs)/profile.tsx`
   - **Lines**: 82-92, 110-112
   - **Component**: `ProfileScreen` with `showUpgradeButton={!isPro}` and `onUpgradePress={handleUpgradePress}`
   - **Action**: Remove `handleUpgradePress` callback, set `showUpgradeButton={false}`

2. **Settings Screen Upgrade Option**
   - **File**: `app/settings/index.tsx`
   - **Lines**: 21-23, 41-60
   - **Action**: Remove entire "Premium" section (lines 41-60) and `handleUpgradePress` function

3. **User Profile Page Upgrade Button**
   - **File**: `app/user/[username].tsx`
   - **Lines**: 63-65, 89-91
   - **Action**: Remove `handleUpgradePress` callback, set `showUpgradeButton={false}`

4. **QuotaBanner Upgrade Button** (if used)
   - **File**: `components/base/QuotaBanner.tsx`
   - **Lines**: 120-129
   - **Action**: Remove `onUpgradeAction` prop and the "Upgrade Plan" button rendering
   - **Note**: Check if QuotaBanner is actually used anywhere - if not, this may not need changes

### ProfileScreen Component Props
**File**: `components/profile/ProfileScreen.tsx`
- **Props to modify**: 
  - `showUpgradeButton` - Should always be `false` after changes
  - `onUpgradePress` - Can be removed entirely or kept but never called
  - **Lines**: 46-48 (interface), 81-83 (defaults), 518-547 (rendering)

## Quota System Flow

### How Quota Checking Works
1. User initiates recipe generation via `useRecipeGenerationFlow.handleGenerateRecipe()`
2. Calls `generateRecipeWithImage()` from recipe store
3. Server-side quota check happens in `supabase/functions/ai-generate-text/index.ts`
4. If quota exceeded, server returns error with `code: 'quota-exceeded'`
5. Error bubbles up to `useRecipeGenerationFlow` catch block
6. **This is where paywall should be triggered** ✅

### Error Codes
- `quota-exceeded` - User hit their recipe generation limit (triggers paywall)
- `billing-delinquent` - Payment issue (should NOT trigger paywall, different flow)
- `user-banned` - Account suspended (should NOT trigger paywall)
- `rate-limited` - Too many requests (should NOT trigger paywall)

## IAP System Details

### Initialization
- IAP initializes automatically when user is authenticated (`app/_layout.tsx` lines 82-94)
- Uses `react-native-iap` library
- Product ID: `com.forkedapp.app.pro.monthly`
- Store: `stores/subscriptionStore.ts`

### Purchase Flow
1. User clicks purchase button in PaywallScreen
2. `purchaseProduct()` called from subscription store
3. Apple purchase dialog appears
4. Purchase listener handles completion
5. Receipt validated via `supabase/functions/validate-apple-receipt/index.ts`
6. Subscription status updated in database
7. `authStore.updateSubscriptionStatus()` called
8. User's `isPro` flag updated

### Receipt Validation
- **Edge Function**: `supabase/functions/validate-apple-receipt/index.ts`
- Validates with Apple's receipt verification API
- Updates `subscriptions` and `user_entitlements` tables
- Returns `{ success: boolean, isPro: boolean }`

## Files to Modify

### Primary Changes
1. **`app/(tabs)/profile.tsx`**
   - Remove `handleUpgradePress` function (lines 82-92)
   - Set `showUpgradeButton={false}` (line 110)
   - Remove `onUpgradePress` prop (line 112)

2. **`app/settings/index.tsx`**
   - Remove `handleUpgradePress` function (lines 21-23)
   - Remove entire "Premium" section (lines 41-60)
   - Remove conditional `{!isPro && ...}` wrapper

3. **`app/user/[username].tsx`**
   - Remove `handleUpgradePress` callback (lines 63-65)
   - Set `showUpgradeButton={false}` (line 89)
   - Remove `onUpgradePress` prop (line 91)

### Optional Cleanup
4. **`components/profile/ProfileScreen.tsx`**
   - Can keep props for backward compatibility but ensure they're never used
   - Or remove props entirely if no other code uses them

5. **`components/base/QuotaBanner.tsx`**
   - Only modify if QuotaBanner is actually used somewhere
   - Remove `onUpgradeAction` prop and button rendering (lines 120-129)

## Testing Checklist

After changes:
- [ ] No upgrade buttons visible in profile screen
- [ ] No upgrade option in settings screen
- [ ] User profile pages don't show upgrade buttons
- [ ] Paywall still appears when quota exceeded during recipe generation
- [ ] Paywall purchase flow still works
- [ ] No broken references or TypeScript errors

## Key Principles

1. **Paywall is reactive, not proactive** - Only show when user hits a limit
2. **No marketing CTAs** - Don't push upgrades, let users discover value first
3. **Friction at the right moment** - Show paywall when user wants to continue using the app
4. **Single entry point** - Only one way to access paywall (quota exceeded)

## Error Handling

The paywall should handle these scenarios gracefully:
- IAP not initialized (show error message)
- Products not loaded (show loading state)
- Product doesn't exist in App Store Connect (show helpful error)
- Network errors (show retry option)
- User cancellation (silently handle, don't show error)

## Related Files Reference

- **IAP Store**: `stores/subscriptionStore.ts`
- **Paywall Component**: `components/paywall/PaywallScreen.tsx`
- **Recipe Generation Hook**: `hooks/useRecipeGenerationFlow.ts`
- **Quota Service**: `services/userQuota.ts`
- **Recipe Generation Service**: `services/recipeGeneration.ts`
- **Receipt Validation**: `supabase/functions/validate-apple-receipt/index.ts`

## Notes

- Superwall has been completely removed - we're using native Apple IAP only
- The paywall screen is a custom React Native component, not a third-party service
- All purchase handling is done through `react-native-iap` library
- Subscription status is managed server-side via Supabase edge functions
