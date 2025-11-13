# Next Steps: Security Hardening Plan

**Last Updated:** January 11, 2025  
**Status:** Phase 1 Complete ✅ | Phase 2 In Progress ⏳ | Phase 3 Pending

---

## ✅ Recently Completed (January 11, 2025)

1. **Fixed Missing Database Function**
   - Created `check_and_consume_usage` RPC function that was causing 500 errors
   - Function now properly enforces quota server-side
   - See: `docs/OVERVIEW/RECIPE_GENERATION_FIX_2025-01-11.md`

2. **Enhanced Edge Function Logging**
   - Added comprehensive logging to `ai-generate-text` Edge Function
   - Can now identify exact failure points from Supabase logs
   - Rate limiting errors properly handled

3. **Fixed Image Prompt Handling**
   - Images now use Gemini-generated `imagePrompt` directly
   - Images match recipe content (no more spaghetti for French toast!)
   - Maintains backward compatibility with fallback

4. **Client Services Refactored**
   - `services/gemini.ts` now calls Edge Function
   - `services/flux.ts` now calls Edge Function
   - `services/recipeGeneration.ts` uses Edge Function endpoints

---

## 🎯 Immediate Next Steps (High Priority)

### 1. Map 402/429 Status Codes to UI

**Why:** Users need clear feedback when they hit quota limits or rate limits.

**Tasks:**
- [ ] Update `app/(tabs)/create.tsx` error handling:
  - Detect 402 status → Show paywall/upgrade prompt
  - Detect 429 status → Show "Rate limited, try again in X minutes"
- [ ] Update `stores/recipe/slices/generationSlice.ts`:
  - Extract status codes from `RecipeGenerationError`
  - Map to user-friendly messages
- [ ] Add error banner component for quota/rate limit scenarios
- [ ] Test with Pro user hitting quota vs Free user hitting quota

**Files to Modify:**
- `app/(tabs)/create.tsx` (error handling around line 145)
- `stores/recipe/slices/generationSlice.ts` (error handling around line 337)
- `lib/errors/recipe-generation.ts` (ensure status codes are preserved)

**Estimated Time:** 2-3 hours

---

### 2. Add Subscription Validation to Edge Functions

**Why:** Pro-only features should be enforced server-side, not just client-side.

**Tasks:**
- [x] Update `supabase/functions/ai-generate-text/index.ts`:
  - Check `user_entitlements.subscription_tier` for Pro features
  - Return 402 if user lacks required subscription
  - Add logging for subscription validation attempts
- [x] Update `supabase/functions/ai-generate-image/index.ts`:
  - Similar subscription validation for Pro image styles
  - Return 402 for unauthorized Pro feature access
- [x] Create shared `supabase/functions/_shared/subscriptions.ts` helper
- [x] Add integration tests for subscription validation
- [x] Test with Free user attempting Pro features
- [x] Test with Pro user accessing Pro features

**Files to Modify:**
- `supabase/functions/ai-generate-text/index.ts` (around line 160)
- `supabase/functions/ai-generate-image/index.ts` (similar logic)
- `supabase/functions/_shared/subscriptions.ts` (new)
- `supabase/functions/_shared/logger.ts` (new)

**Estimated Time:** 2-3 hours

---

### 3. Seed Test Entitlements

**Why:** Need test data to verify subscription validation works correctly.

**Tasks:**
- [x] Create test users with different subscription tiers:
  - Free tier user
  - Plus tier user
  - Pro tier user
  - Trial user
- [x] Create `supabase/seeds/entitlements_seed.sql` seed script
- [x] Create `supabase/seeds/README.md` with documentation
- [ ] Execute seed via Supabase CLI or direct SQL (manual step)
- [ ] Verify quota limits are correct for each tier
- [ ] Document test user credentials (in secure location)

**Files Created:**
- `supabase/seeds/entitlements_seed.sql`
- `supabase/seeds/README.md`

**Manual Execution Required:**
```bash
# Run against staging database
supabase db reset --linked
# Or execute SQL directly:
psql "postgresql://[staging-connection]" -f supabase/seeds/entitlements_seed.sql
```

**Estimated Time:** 1 hour

---

## 📋 This Week (Medium Priority)

### 4. Update Quota Services Architecture

**Why:** Currently `services/userQuota.ts` uses direct RPC calls. For consistency, should route through Edge Function, but this is optional since RPC is already server-authoritative.

**Tasks:**
- [ ] Evaluate if Edge Function wrapper is needed (may be overkill)
- [ ] If keeping direct RPC, document that it's server-authoritative
- [ ] Ensure local quota state is UI-only (not used for enforcement)
- [ ] Add comments clarifying architecture

**Files to Review:**
- `services/userQuota.ts`
- `services/quotaState.ts`

**Estimated Time:** 1-2 hours

---

## 🔒 This Sprint (Lower Priority)

### 5. Implement Encryption for Local Data

**Why:** Protect user data stored locally (cookbook, drafts, etc.)

**Tasks:**
- [ ] Add `react-native-mmkv` to package.json
- [ ] Create `lib/cryptoStorage.ts` with encrypted MMKV
- [ ] Update `stores/recipeStore.ts` to use encrypted storage
- [ ] Update `utils/offlineStorage.ts` to use encrypted storage
- [ ] Add key rotation function
- [ ] Create privacy settings screen

**Estimated Time:** 4-6 hours

---

### 6. Add CI/CD Guardrails

**Why:** Prevent secrets from being committed or shipped in bundles.

**Tasks:**
- [ ] Add secret scanning to GitHub Actions (trufflehog or gitleaks)
- [ ] Create `scripts/audit-bundle.js` to check for API keys in built bundle
- [ ] Fail CI if secrets detected
- [ ] Add pre-commit hook for secret scanning

**Estimated Time:** 2-3 hours

---

### 7. Complete Logging Updates

**Why:** Some files still use direct `console.log` calls.

**Tasks:**
- [ ] Audit remaining files for console calls
- [ ] Replace with redacting logger
- [ ] Verify ESLint catches violations
- [ ] Update any remaining verbose logging

**Estimated Time:** 2-3 hours

---

## 📊 Progress Tracking

### Phase 1: Critical Security Fixes ✅ ~95% Complete
- [x] Move secrets to Edge Functions
- [x] Implement redacting logger
- [x] Harden production logs
- [x] Client services refactored
- [ ] Map 402/429 to UI (next)

### Phase 2: Quota & Entitlements ⏳ ~70% Complete
- [x] Create quota tables
- [x] Create check-and-consume RPC
- [x] Fix missing RPC function
- [ ] Add subscription validation (next)
- [ ] Update quota services architecture (optional)

### Phase 3: Encryption & CI/CD ⏳ 0% Complete
- [ ] Encrypt local data
- [ ] Add CI/CD guardrails
- [ ] Red-team checklist

---

## 🎯 Recommended Order of Execution

1. **Map 402/429 to UI** (2-3 hours) - Immediate user impact
2. **Add subscription validation** (2-3 hours) - Security requirement
3. **Seed test entitlements** (1 hour) - Needed for testing above
4. **Update quota services** (1-2 hours) - Architecture cleanup
5. **Implement encryption** (4-6 hours) - Data protection
6. **Add CI/CD guardrails** (2-3 hours) - Prevent regressions
7. **Complete logging updates** (2-3 hours) - Code quality

**Total Estimated Time:** 14-21 hours

---

## 📚 Related Documentation

- Security Hardening Progress: `SECURITY_HARDENING_PROGRESS.md`
- Recipe Generation Fix: `docs/OVERVIEW/RECIPE_GENERATION_FIX_2025-01-11.md`
- Risks & Next Steps: `docs/OVERVIEW/sections/risks-and-next-steps.md`
- Key Rotation Runbook: `docs/runbooks/key-rotation.md`
- Incident Response Runbook: `docs/runbooks/incident-response.md`

