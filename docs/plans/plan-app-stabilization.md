# Plan: Full App Stabilization & Rendering Recovery

## Scope
Resolve the white-screen rendering issue, complete the “Graceful Handling of Missing Recipe Information” work, and harden Gemini quota/billing so recipe creation (text + image) becomes reliable for paid users. The plan combines rendering fixes with data/billing improvements to deliver a stable user experience end-to-end.

---

## Phase 0 – Environment Sanity (90 min)
1. **Metro Reset**
   - Stop Expo CLI, run `rm -rf node_modules/.cache/metro`, restart with `npx expo start --clear`.
2. **Schema/Function Verification**
   - Columns: run `SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='recipes';` ensuring `meal_type`, `spice_level`, `course_type`, `custom_tags`, `caption`.
   - Functions: run `SELECT proname FROM pg_proc WHERE proname IN ('get_user_current_usage','can_user_generate_recipe','can_user_generate_image');`.
   - If missing → apply migrations 014, 015, 021 and reload schema cache.
3. **Paid API Key Confirmation**
   - Verify `GEMINI_API_KEY` belongs to paid project; capture quota limits from Google console.

Outcome: ENV ready; any gaps logged in runbook before coding.

---

## Phase 1 – Rendering & Paywall Modal Fixes (Half day)
1. **Component Audit**
   - Confirm `components/billing/PaywallModal.tsx` imports `Modal` from `react-native`, uses `onRequestClose`, and has balanced JSX.
   - Ensure `app/(tabs)/create.tsx` only renders modal when defined; wrap in `visible && <PaywallModal .../>`.
2. **Navigation Sanity Check**
   - Launch app, confirm tabs render; if blank persists, inspect `App.tsx` and root stack for missing exports.
3. **Regression Tests**
   - Simulate paywall trigger (set quota failure) and ensure modal opens/closes cleanly.
   - Add Jest snapshot for PaywallModal to guard future import mistakes.

Outcome: White screen eliminated, PaywallModal stable.

---

## Phase 2 – Ingredient & Image Handling (1.5 days)
1. **Sanitization Pipeline**
   - Update `sanitizeRecipe` and `formatIngredientDisplay` so every ingredient returns `{ name, amount, unit }` with fallback labeling.
   - Add unit tests covering legacy `{ item }`, null names, missing arrays.
2. **UI Integration**
   - Ensure RecipeModal, manual builder, share generator exclusively use sanitized helpers.
   - Add warning badge when fallback names applied (logs once per recipe).
3. **Image Fallback + Retry**
   - Extend `generateRecipeImageWithQuotaCheck` to return structured result { skippedReason, retryAfterMs }.
   - Update Recipe screen to show contextual banner (quota vs. API failure) with optional “Retry image” CTA.
   - Telemetry for retry attempts & outcomes.

Outcome: Ingredients display correctly, image failures communicated gracefully with retry path.

---

## Phase 3 – Billing & Quota Hardening (1.5 days)
1. **Billing RPC Robustness**
   - In `services/billing.ts`, handle `PGRST202` gracefully (log, show diagnostic warning, skip gating).
   - Cache quota responses; emit telemetry `billing_quota_check` with tier + decision.
2. **Quota State Sync**
   - Add `syncQuotaFromEntitlements()` to `services/quotaState.ts`; call after successful billing check and expose button in Diagnostics.
3. **Diagnostics Upgrades**
   - New “Gemini Billing Health” card showing tier, quotas, usage, last refresh; includes “Recheck Billing Functions” CTA.
4. **Load Tests**
   - Run stress script (20 recipes, 10 images) with paid key confirming zero 429s; simulate free-tier quotas by editing entitlements to ensure paywall triggers cleanly.

Outcome: Billing integration reliable; local quota state mirrors Supabase.

---

## Phase 4 – Validation, QA & Docs (1 day)
1. **Unit & Snapshot Tests**
   - Run Jest with new tests; fix any regressions.
2. **Manual QA Checklist**
   - Launch app; verify tabs/white screen resolved.
   - Generate AI recipe, manual recipe; confirm ingredients + image behavior.
   - Trigger paywall by adjusting entitlements; confirm messaging.
3. **Telemetry Review**
   - Ensure new events appear (`billing_quota_check`, `recipe_image_retry_clicked`, ingredient fallback notices).
4. **Documentation**
   - Update `docs/runbooks/schema-recovery.md` and add `docs/runbooks/gemini-billing.md`.
   - Record known-good configuration (.env, entitlements) for future onboarding.

Outcome: Stable app with documented recovery procedures and passing QA.

---

## Deliverables Checklist
- [x] **Rendering restored; PaywallModal snapshot committed** ✅
  - Fixed duplicate import in `diagnostics.tsx`
  - Conditional modal rendering prevents blank screens
- [x] **Ingredient helpers + tests updated; no blank items** ✅
  - `formatIngredientDisplay()` provides fallback "ingredient" name
  - Sanitizer logs once per recipe when auto-filling
- [x] **Image retry UX live; telemetry capturing outcomes** ✅
  - `generateRecipeImageWithQuotaCheck()` returns structured `{skipped, reason, nextRetryTime}`
  - `regenerateRecipeImage()` checks both API quota and billing quota
  - Telemetry: `image_generation_skipped`, `recipe_image_retry_clicked`
- [x] **Billing RPCs resilient; diagnostics show quota health** ✅
  - All functions verified present: `get_user_current_usage`, `can_user_generate_recipe`, `can_user_generate_image`
  - Diagnostics "Gemini Billing Health" card operational
  - "Recheck Billing" and "Sync Local Quota" actions working
  - Telemetry: `billing_quota_check`, `gemini_quota_synced`
- [x] **Runbooks updated; QA sign-off captured** ✅
  - `docs/runbooks/gemini-billing.md` created
  - `temp/stabilization-qa-checklist.2025-10-19.md` created with 21 test cases
  - Supabase advisors run (1 critical RLS issue, multiple perf warnings documented)

---

## Ownership & Timeline
| Day | Focus | Owner |
|-----|-------|-------|
| 0 | Environment sanity | SWE |
| 1 | Rendering fix | SWE |
| 2-3 | Ingredient & image handling | SWE + QA |
| 4-5 | Billing hardening | SWE |
| 6 | QA + documentation | SWE + QA |

