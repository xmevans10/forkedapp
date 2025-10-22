# Plan: Platform Resilience & Observability

## Overview
Recent feature work introduced new auth flows, diagnostics, and AI quota handling, but the platform still has gaps that can break production (e.g., quota state mutation, missing reset UI, brittle Supabase setup). This plan hardens the platform layer so authentication, environment configuration, and background services behave predictably and remain observable.

## Objectives
1. Close outstanding auth/account management flows (OAuth redirects, password reset, deletion messaging).
2. Guarantee the app always targets the correct Supabase + Gemini configurations with actionable diagnostics.
3. Stabilize Gemini quota handling and AI pipeline recovery so UI surfaces stay in sync with backend state.
4. Expand telemetry, runbooks, and automated checks so regressions are caught before shipping.

## Workstreams

### A. Identity & Account Hardening
- Audit OAuth redirect URIs across Expo dev, production, iOS, and Android; update `app/auth.tsx`, `services/auth.ts`, and provider console configs.
- Implement the password reset completion screen (`app/reset-password.tsx`) that consumes Supabase redirect parameters and confirms success/failure.
- Document and, if possible, wire an account deletion flow (Edge Function or manual request messaging in `app/settings/AccountSection.tsx`).
- Emit telemetry events (`auth_oauth_success`, `password_reset_complete`, etc.) for debugging.

### B. Supabase Environment & Diagnostics
- Ensure `Constants.expoConfig?.extra` always reads the expected Supabase project (matching migrations such as `20251018012935`) and surface the details in `app/diagnostics.tsx`.
- Add defensive checks in diagnostics (`testConnection`) with clear errors when env vars are missing or wrong; update `SUPABASE_SETUP_INSTRUCTIONS.md`.
- Produce a runbook `/docs/runbooks/env-verification.md` describing cache clearing (Metro), `.env` expectations, and sanity checks.

### C. AI Quota & Pipeline Reliability
- Fix `services/quotaState.ts` to deep-clone the default state, preventing mutation bugs that block auto-recovery and manual reset.
- Thread `generateRecipeInfographic()` skip metadata through `stores/recipeStore.ts`, `app/generating.tsx`, and `components/recipe/GeneratingModal.tsx` so users see real-time “image unavailable” messaging.
- Externalize Gemini model selection (text + image) via `constants/config.ts` or Expo config so operations can rotate models without a code change.
- Expand cooldown/force-enable logging in `utils/telemetry.ts` and confirm diagnostics reflect the latest state.

### D. Telemetry & QA Automation
- Centralize telemetry documentation (e.g., `/docs/telemetry/index.md`) listing payloads for auth, quota, manual/remix events.
- Add a lightweight automated check (Jest or detox harness) that exercises quota reset and environment detection to catch regressions.
- Update QA evidence templates (`qa-evidence/gemini-quota-fallbacks.md`, `qa-evidence/manual-and-remix.md`) with new steps introduced above.

## Dependencies
- Service-role key management for account deletion actions.
- Existing diagnostics surface in `app/diagnostics.tsx`.

## Acceptance Criteria
- Auth flows (OAuth, password reset, deletion messaging) work end-to-end with telemetry evidence.
- Diagnostics clearly report Supabase/Gemini configuration mismatches and quota state.
- Quota state reset/auto-recovery works reliably; generating modal reflects skip status.
- Telemetry/runbooks give the team repeatable procedures with automated verification.

## References
- `app/auth.tsx`, `app/reset-password.tsx`, `app/settings/*`
- `services/auth.ts`, `services/quotaState.ts`, `services/recipeGeneration.ts`
- `constants/config.ts`, `utils/telemetry.ts`
- `app/diagnostics.tsx`, `SUPABASE_SETUP_INSTRUCTIONS.md`
