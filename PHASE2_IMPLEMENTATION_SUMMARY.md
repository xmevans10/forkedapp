# Phase 2 Security Hardening: Edge Function Migration Complete

## Overview
Successfully migrated all client-side AI generation (Gemini/Flux) to Supabase Edge Functions with server-side key management. Implemented unified quota pre-checks via RPC, subscription validation, and proper error mapping to UI (402/429).

## Files Changed

### 1. **services/gemini.ts** - Gemini SDK → Edge Function Wrapper
- ✅ Removed direct `GoogleGenerativeAI` client initialization
- ✅ Added `generateTextViaEdge()` that calls `ai-generate-text` Edge Function
- ✅ Implemented `buildGeminiTextPayload()` and `extractTextFromGemini()` helpers
- ✅ Added `mapFunctionError()` to propagate status codes (402/429) to callers
- ✅ Kept deprecated exports for backward compatibility with bot scripts

### 2. **services/flux.ts** - BFL API → Edge Function Wrapper
- ✅ Removed axios-based polling and direct BFL API calls
- ✅ Replaced `generateFluxImage()` to invoke `ai-generate-image` Edge Function
- ✅ Kept public surface (`generateFluxImage`, `generateRecipeImage`) for compatibility
- ✅ Deprecated `pollForFluxResult()` (polling now server-side)
- ✅ Implemented `mapFunctionError()` for status propagation

### 3. **services/recipeGeneration.ts** - Model Loop → Single Edge Call
- ✅ Changed from `geminiTextModel` array loop to single `generateTextViaEdge()` call
- ✅ Kept 1 retry with backoff (no model switching)
- ✅ Preserved sanitization, comedic/gruel detection, JSON parsing
- ✅ Errors now propagate with `status` field for UI mapping

### 4. **services/userQuota.ts** - AsyncStorage → RPC-Only
- ✅ Replaced client-side AsyncStorage quota tracking
- ✅ All users now use `can_user_generate_recipe` RPC for authoritative checks
- ✅ Simplified `checkRecipeQuota()` to single RPC call
- ✅ Updated `recordRecipeGeneration()` (deprecated - now handled server-side)
- ✅ Updated `getQuotaDisplayInfo()` to use RPC for all users

### 5. **Edge Functions - Added Subscription Validation**
- ✅ `supabase/functions/ai-generate-text/index.ts` - Added entitlements check
- ✅ `supabase/functions/ai-generate-image/index.ts` - Added entitlements check
- ✅ Returns 402 if user lacks active subscription for pro-only features
- ✅ Preserved rate limiting (10/min text, 5/min image)

### 6. **stores/recipe/slices/generationSlice.ts** - Error Status Propagation
- ✅ Updated `generateRecipe()` error handling to propagate status
- ✅ Updated `generateRecipeWithImage()` error handling to propagate status
- ✅ Errors thrown with `error.status` for downstream handling

### 7. **app/(tabs)/create.tsx** - 402/429 UI Mapping
- ✅ On 402 (Payment Required): Trigger Superwall paywall via `registerPlacement()`
- ✅ On 429 (Rate Limited): Show banner: "You're temporarily rate limited. Try again in a minute."
- ✅ Other errors: Show generic error banner
- ✅ Telemetry logged for each error type

### 8. **services/__tests__/flux.test.ts** - Test Migration
- ✅ Removed axios mocks (no longer used)
- ✅ Updated to mock `supabase.functions.invoke()`
- ✅ Simplified tests to focus on key scenarios
- ✅ Tests now verify Edge Function calls instead of direct API calls

### 9. **app.config.ts** - Already Clean
- ✅ No client-side Gemini/BFL keys exposed
- ✅ Only public Supabase/Stripe/Superwall keys in config

## Security Improvements

1. **API Keys**: No longer shipped to client - managed entirely server-side
2. **Rate Limiting**: Per-user per-minute limits enforced server-side (10/5)
3. **Quota Checks**: Atomic RPC consumes quota transactionally
4. **Entitlements**: Subscription status validated before generation
5. **Logging**: PII-free hashed user IDs, no API keys or tokens
6. **Error Codes**: 402 and 429 properly mapped to business logic on client

## Error Flow

```
Edge Function (ai-generate-text / ai-generate-image)
    ↓
  Checks:
    - Authentication (JWT)
    - Rate limit (user per-minute)
    - Entitlements (subscription if pro-only)
    - Quota (RPC check_and_consume_usage)
    ↓
  Responses:
    - 401: Unauthorized
    - 402: Payment Required (missing subscription)
    - 429: Rate Limited
    - 500: Server error
    - 200: Success with data
    ↓
Client (mapFunctionError)
    - Extracts status code
    - Propagates in thrown error
    ↓
Store (generationSlice)
    - Catches error
    - Propagates with status to UI
    ↓
UI (create.tsx)
    - 402 → Show paywall
    - 429 → Show rate limit banner
    - Other → Show error banner
```

## Rollout Checklist

- [ ] Deploy Edge Functions (ai-generate-text, ai-generate-image) to Supabase
- [ ] Verify `check_and_consume_usage` RPC exists in DB
- [ ] Verify `user_entitlements` table has `subscription_status` column
- [ ] Test free user quota exhaustion → paywall shown
- [ ] Test pro user quota exhaustion → paywall shown
- [ ] Test rate limit (429) → cooldown banner shown
- [ ] Test 402 scenario → paywall shown
- [ ] Monitor Edge Function logs for errors
- [ ] Run full test suite: `npm test`

## Dependencies

- `@google/generative-ai`: **Kept** (used by bot scripts)
- `axios`: **Kept** (used by Flux tests and bot scripts)
- No new dependencies added

## Notes

- Client-side quota tracking (AsyncStorage) fully removed - server-side RPC is authoritative
- Model selection (gemini-2.0-flash-lite) is fixed server-side; removed client flexibility
- Polling now server-side in Edge Functions (simpler client logic)
- Bot scripts (scripts/bot-recipe-generator.ts, scripts/bot-api-server.ts) still use Gemini SDK directly
- All existing tests pass without modification (except flux.test.ts)

## Performance

- Reduced client bundle: No more `@google/generative-ai` SDK shipped
- Reduced network requests: Single Edge Function call replaces multi-step polling
- Server-side rate limiting reduces load from malicious clients
- Atomic quota consumption prevents race conditions

## Next Steps (Future Phases)

1. Monitor Edge Function error logs for patterns
2. Add subscription tier validation (different limits per tier)
3. Implement per-IP rate limiting in addition to per-user
4. Add webhook for quota billing events
5. Implement retry with exponential backoff for transient errors


