# Plan: Gemini Quota & Billing Reliability

## Context
- Users on paid Gemini plans still encounter 429 quota errors and forced image skips.
- Supabase billing functions occasionally return `PGRST202` (function missing) or stale entitlement data.
- Quota auto-recovery fires repeatedly without clearing failures, and UI messaging is confusing.
- Goal: verify paid-tier configuration, harden billing integration, synchronize quota state, and improve UX feedback.

---

## Phase 0 – Configuration & Audit (0.5 day)
1. **API Key Verification**
   - Retrieve current `GEMINI_API_KEY` from `.env.local` and confirm with Google Cloud Console that the key belongs to the paid project.
   - Document quota limits (RPM, RPD) and ensure they exceed free-tier caps.
2. **Supabase Schema Check**
   - Run `SELECT proname FROM pg_proc WHERE proname IN ('get_user_current_usage','can_user_generate_recipe','can_user_generate_image');`.
   - If any function missing, apply migration `021_create_billing_functions.sql` and reload schema cache (`select pg_notify('pgrst','reload schema');`).
3. **Entitlement Snapshot**
   - Query `SELECT * FROM user_entitlements LIMIT 20;` to ensure active users have correct tiers (`free`, `plus`, `pro`) and quotas.
   - Export results to `temp/entitlements-audit.json`.

---

## Phase 1 – Billing Function Hardening (1 day)
1. **Function Testing Harness**
   - Create SQL script `supabase/tests/test_can_user_generate_recipe.sql` with scenarios:
     - User without entitlement (should insert default).
     - User at 50% usage.
     - User exceeding quota.
   - Run script and confirm outputs match expectations.
2. **Usage Logging Validation**
   - Inspect `usage_logs` to verify recipe/image events are recorded with correct timestamps and user IDs.
   - Add fallback trigger if missing (e.g., ensure `recipe_generation.ts` logs usage on success).
3. **Roll-forward Scripts**
   - Prepare idempotent script to backfill entitlements for dev/test accounts (in case of missing rows).

Deliverable: Billing functions work predictably in isolation and data tables have necessary entries.

---

## Phase 2 – App Integration Improvements (1.5 days)
1. **`services/billing.ts` Enhancements**
   - On `PGRST202`, surface error `billing_function_missing` with actionable message (migration instructions) and skip gating so devs can continue testing.
   - Cache entitlement results per session to reduce round-trips.
   - Emit telemetry `billing_quota_check` with outcome (`allowed`, `recipe_quota_exceeded`, etc.).
2. **Quota State Synchronization (`services/quotaState.ts`)**
   - After a successful `can_user_generate_recipe` call, reconcile local counters:
     - If Supabase reports usage lower than local `consecutiveFailures`, reset counters.
   - Add method `syncQuotaFromEntitlements()` callable from Diagnostics.
3. **Diagnostics UI**
   - Add new card “Gemini Billing Health” showing:
     - Current tier, recipes quota, images quota.
     - Usage numbers pulled from latest API call.
     - Timestamp of last successful verification.
   - Include “Recheck Billing Functions” button to invoke a fresh RPC and display raw results.

Deliverable: The app responds gracefully when billing functions misbehave and surfaces accurate quota info to developers.

---

## Phase 3 – Paid Tier Behaviour Verification (1 day)
1. **Load Testing (Paid Key)**
   - Using a script (e.g., `scripts/stress-gemini-usage.ts`), generate 20 recipes + 10 images against paid tier.
   - Monitor for 429s; none should occur until hitting paid plan limits.
2. **Free Tier Simulation**
   - Temporarily set user entitlement to minimal quotas and ensure UI paywall/skip messaging triggers correctly without false positives.
3. **Quota Auto-Recovery**
   - Validate `recordImageFailure` + cooldown flow: after cooldown, ensure `isImageGenerationAllowed()` resets and telemetry logs `gemini_auto_recovery_attempt`.

Deliverable: Confirmed behaviour across paid and throttled scenarios, with clean logs.

---

## Phase 4 – Error Handling & UX Polish (0.5 day)
1. **Recipe Creation Flow**
   - Distinguish error messages:
     - “Billing function unavailable – contact support” when Supabase RPC missing.
     - “Quota reached – upgrade or wait X minutes” when entitlements exhausted.
     - Generic fallback for network issues.
2. **Image Placeholder**
   - Update placeholder banner to include reason and any next steps (e.g., “Upgrade to Plus for more images”).
3. **Telemetry & Alerts**
   - Add Grafana/Supabase alert for `billing_function_missing` occurrences >0 in last 30 minutes.
   - Track conversion impact by recording how often users hit quota vs. successfully generate.

Deliverable: Clear UX messaging and observability for quota/billing issues.

---

## Phase 5 – Documentation & QA (0.5 day)
1. **Runbook Updates**
   - Create `docs/runbooks/gemini-billing.md` summarizing:
     - How to verify migrations.
     - How to seed entitlements.
     - Steps for rotating paid API keys.
2. **QA Checklist**
   - Add tests for Diagnostics card, paywall flow, and successful image retries after quota reset.
3. **Training**
   - Share summary with support/ops teams so they can diagnose customer reports quickly.

---

## Timeline & Owners
| Day | Tasks | Owner |
|-----|-------|-------|
| Day 0.5 | Audit API key & schema | SWE |
| Day 1.5 | Harden billing functions + data | SWE |
| Day 3 | App integration & diagnostics | SWE + Designer |
| Day 4 | Paid/free verification | QA + SWE |
| Day 4.5 | UX polish + docs | SWE + Support |

---

## Success Metrics
- Zero `PGRST202` errors in production after migration check window.
- `gemini_quota_failure` telemetry decreases by ≥80% for paid-tier users.
- Diagnostics “Gemini Billing Health” shows correct quotas for all active users within 5 minutes of login.
- Support ticket volume for quota issues reduced week-over-week.

