# Forked MVP Technical Plan (2025-01-17)

## 1. Purpose & Vision
- Ship a dependable mobile experience where users can **generate, review, and publish custom recipes** backed by Supabase in Q1 2025.
- Focus on a polished core loop (auth → recipe generation → preview → publish → discover) with enough observability and safeguards to operate in production.

## 2. Problem Baseline
Derived from `temp/COMPREHENSIVE_PROBLEM_STATEMENT.2025-01-17.md`.

- **Migration system failures**: Validation and unique-constraint gaps block local→cloud sync; guard prevents retries.
- **Seed recipe fallbacks**: `app/(tabs)/index.tsx` displays demo data from `seed-recipes.json`, masking real state.
- **Gemini quota/model issues**: Image generation uses unpaid models, returning 429s and leaving recipes incomplete.
- **Supporting issues**: Strict prompt schema, partial telemetry, AsyncStorage guard, lack of observability, unfinished OAuth handling, and several UX flows (comments, follows, sharing) needing verification.

## 3. MVP Success Criteria
- **Functional**
  - Authenticated users can generate, preview, edit, and publish recipes end-to-end without manual intervention.
  - Feed, search, and profile tabs reflect published content consistently for the author and other users.
  - Social interactions (like, save) persist and render correctly.
- **Operational**
  - Migrations run idempotently with validation and telemetry that distinguish success, sanitization, and quarantine outcomes.
  - Secrets, storage policies, and automated scripts use least-privilege credentials; no hard-coded keys in repo or build artifacts.
  - Crash/error reporting (Sentry) and basic analytics are wired for the core flows.
- **Quality**
  - TypeScript, lint, and smoke tests run clean in CI before release.
  - Manual QA checklist passed on iOS (primary launch platform) with documented evidence.

## 4. Scope & Non-Goals
- **In scope**
  - Email + social login via Supabase.
  - Recipe generation using Gemini, including prompt handling and optional image workflow.
  - Publishing, feed browsing, search, saves, likes, and profile counts.
  - Recipe backfill migration for legacy drafts.
  - Basic notifications (in-app list) and telemetry.
- **Out of scope (for MVP)**
  - Push notifications, biometric auth, offline sync beyond local drafts, Android release, extensive social graph features (comments, remixes) beyond what already exists.
  - Advanced moderation, paid plans, or localization.

## 5. Release Blockers (must be cleared before Phase 3 exit)
1. **Migration fix**: Align prompt sanitization with schema and repair Supabase upsert constraint; verify telemetry counts.
2. **Storage policy rollout**: Apply `20250117090000_tighten_storage_policies.sql` and ensure client uploads use `<user_id>/…` paths.
3. **Secrets hygiene**: Rotate exposed keys, enforce env-based config, scrub historical docs before sharing.
4. **Automated checks**: `npx tsc --noEmit`, lint, and smoke tests run locally and in CI.
5. **Monitoring**: Sentry DSN configured; migration and recipe generation emit structured telemetry.

## 6. Roadmap Overview

| Phase | Goal | Duration (est.) | Primary Outputs |
| --- | --- | --- | --- |
| **Phase 0 – Foundation Repair** | Unblock migrations, secure credentials, baseline observability | 1 week | Schema fixes, storage migration, rotated keys, CI checks |
| **Phase 1 – Core Loop Completion** | Harden auth→generate→publish loop | 1.5 weeks | Stable migration run, happy-path QA, feed/search consistency |
| **Phase 1.5 – Manual Creation & Remix Revival** | Offer polished manual entry and working remix flow | 1 week | Manual builder/interstitial, remix pipeline verified |
| **Phase 2 – Social & Discovery Polish** | Ensure saves/likes/search/profile/comment parity | 1 week | Verified social interactions, pagination, comments, follows |
| **Phase 2.5 – Delight & Virality Enhancements** | Boost shareability and growth hooks | 1 week | Share/export flows, trend surfacing, referral prompts |
| **Phase 3 – Reliability & Release Readiness** | Monitoring, release process, documentation | 1 week | Sentry & analytics, smoke tests, release checklist |
| **Phase 4 – Launch & Support** | Final QA, rollout, post-launch guardrails | 0.5 week | App Store deliverables (iOS), runbooks, triage cadence |

---

## 6.1 Current Focus (October 2025)

**Status**: ✅ **Week 3 Complete** | 🔄 **Transitioning to Week 5**  
**Last Updated**: October 21, 2025  
**Status Report**: `temp/week3-wrap-status.2025-10-21.md`

| Initiative | Status | Summary | Key Files |
| --- | --- | --- | --- |
| **Rendering & Paywall Stabilization** | ✅ **COMPLETE** | PaywallModal, ingredient helpers, image retry UX, billing RPC resilience, diagnostics card all operational. | `app/(tabs)/create.tsx`, `components/billing/PaywallModal.tsx`, `docs/plans/plan-app-stabilization.md`, `docs/runbooks/gemini-billing.md` |
| **Graceful Recipe Content Handling** | ✅ **COMPLETE** | Ingredient normalization with fallbacks, image retry flow with quota awareness, validation telemetry, diagnostics integration all implemented. | `utils/validation.ts`, `services/recipeGeneration.ts`, `app/recipe/[id].tsx`, `docs/plans/plan-graceful-missing-info.md` |
| **Gemini & Flux Billing Reliability** | ✅ **COMPLETE** | PGRST202 handling, quota synchronization, diagnostics UI, usage logging all operational. Load testing recommended but not blocking. | `services/billing.ts`, `services/quotaState.ts`, `app/diagnostics.tsx`, `docs/plans/plan-gemini-quota-billing.md`, `docs/runbooks/gemini-billing.md` |
| **Flux Image Migration** | ✅ **COMPLETE** | Flux1.1 Pro fully integrated and operational. Legacy Gemini image code removed. Cost tracking at $0.04/image verified. | `services/flux.ts`, `services/recipeGeneration.ts`, `docs/implementation-history/flux-migration-2025-10-20.md` |
| **Chef Ultra (Step Images)** | 📋 **V2 / DEFERRED** | Feature scoped for future release. Not in current sprint. | `docs/plans/plan-chef-ultra-v2.md` |

---

## 6.2 Codebase Audit & Cleanup Plan

**Status**: ✅ **COMPLETE** (October 20, 2025)  
**Completion Report**: `docs/implementation-history/cleanup-complete-2025-10-20.md`

### Completed Actions
All cleanup phases successfully executed:
- ✅ **Phase A-B**: Documentation archived to `docs/implementation-history/`, unused imports removed
- ✅ **Phase C**: Legacy directory (`/legacy`) deleted with CI validation
- ✅ **Phase D**: Root test scripts deleted (3 files)
- ✅ **Phase E**: Legacy Gemini image code removed (~367 lines from `services/recipeGeneration.ts`)

### Impact Summary
- **Total code removed**: ~500+ lines of obsolete/legacy code
- **Files cleaned**: Root test scripts, `/legacy` directory, legacy Gemini image functions
- **CI status**: ✅ All checks passing (`npm run check:imports`, linting, TypeScript)
- **Regressions**: Zero - Flux operates independently of removed code

### Archived Documentation
Cleanup documentation permanently preserved in `docs/implementation-history/`:
- `cleanup-complete-2025-10-20.md` - Final completion report
- `cleanup-phases-ab-2025-10-20.md` - Phase A & B execution details
- `cleanup-audit-2025-10-20.md` - Original audit and planning document

**Result**: Repository cleaned, maintainable, and focused on active Flux pipeline with zero functional regressions.

---

## 6.3 Sprint Plan to MVP Launch (6 Weeks)

| Week | Sprint Theme | Status | Tasks (File References) | Exit Criteria |
| --- | --- | --- | --- | --- |
| **Week 1** | **Stabilize Rendering & Content** | ✅ **COMPLETE** | PaywallModal fix, ingredient/image fallbacks, diagnostics schema checks. | Create screen renders without white screen; recipe modal shows clean ingredients/image states; diagnostics reports schema status without errors. |
| **Week 2** | **Quota & Billing Reliability** | ✅ **COMPLETE** | Billing RPC telemetry, quota state sync, Flux usage logging, runbook created. | No `PGRST202` exceptions in logs; diagnostics "Gemini Billing Health" shows accurate quotas; telemetry confirms $0.04 cost per image. |
| **Week 3** | **Flux Adoption & Cleanup** | ✅ **COMPLETE** | Flux migration cleanup complete, legacy Gemini code removed (~367 lines), cleanup docs archived. Verification: `temp/week3-wrap-status.2025-10-21.md` | Flux images generated for 95% of test recipes; no legacy Gemini image calls remain; dashboards display Flux metrics. |
| **Week 4** | **Chef Ultra Prototype** | 📋 **DEFERRED TO V2** | Feature scoped for future release. Not blocking MVP launch. | (V2 work - not in current sprint) |
| **Week 5** | **QA, Social & Feed Parity** | 🔄 **NEXT UP** | Re-run social/search acceptance tests (`qa-evidence` updates); ensure `useRecipeCounts` and feed synchronization; polish share/export flows; finalize manual/remix QA. | QA sign-off for core and social loops; share/export functioning or intentionally deferred with rationale. |
| **Week 6** | **Release Hardening & Launch Prep** | 📋 **PLANNED** | Configure Sentry & analytics; run CI lint/tsc/tests; produce release checklist (`docs/runbooks/schema-recovery.md`, `docs/runbooks/gemini-billing.md` merged into launch guide); prepare App Store assets. | CI green, launch checklist signed, App Store package ready, observability hooks confirmed. |

---

## 7. Phase Details

### Phase 0 – Foundation Repair
**Goals**
- Fix migration pipeline blockers and security gaps.
- Stand up developer tooling for repeatable builds.

**Key Tasks**
1. **Prompt validation alignment**
   - Decide on prompt fallback strategy and implement (likely default to title in `utils/validation.ts` + update `types/database.ts`).
   - Expand tests in `temp/MIGRATION_FAILURE_ANALYSIS.2025-01-17.md` to include acceptance steps.
2. **Supabase upsert fix**
   - Modify migrations to add a proper unique constraint (`ALTER TABLE recipes ADD CONSTRAINT ... UNIQUE (user_id, client_temp_id) NULLS NOT DISTINCT`).
   - Update `services/recipes.ts` to target the new constraint or fallback to `select->update/insert`.
3. **Telemetry counter fix**
   - Patch `stores/recipeStore.ts` to compute fresh `quarantined` count before logging/emitting events.
4. **Storage policy rollout**
   - Apply `supabase/migrations/20250117090000_tighten_storage_policies.sql` in Supabase.
   - Smoke-test avatar upload and recipe-image upload with `<user_id>/...` paths; update docs with results.
5. **Secrets rotation & audit**
   - Rotate Gemini and Supabase keys referenced in docs; update `.env.example` and secret manager.
   - Sanitize or archive historical files containing old secrets.
6. **OAuth configuration audit**
   - Validate Expo deep link + Supabase redirect URIs (`forked://auth/callback`, `forked://reset-password`) across development and production builds.
   - Document provider setup (Google/Apple) and ensure environment variables/keys exist for release builds.
7. **Password reset flow**
   - Implement `app/reset-password.tsx` screen to handle Supabase password update and hook from `AuthScreen`.
   - Add telemetry for reset-request and reset-complete events.
8. **CI / tooling baseline**
   - Restore `npm run lint` (add script if missing) and `npx tsc --noEmit`; set up GitHub Actions pipeline.

**Exit Criteria**
- Migration rerun on a device succeeds (12/12 legacy drafts handled).
- CI pipeline runs lint + TypeScript without manual steps.
- No plain-text secrets in repo history accessible to team.

### Phase 1 – Core Loop Completion
**Goals**
- Guarantee the main user journey works reliably: login → generate → preview → publish → view.

**Key Tasks**
1. **Happy path QA**
   - Execute recipe creation from prompt input through feed display; log evidence in `/qa-evidence/`.
   - Verify prompt/title handling, ingredient sanitization, and Supabase inserts.
2. **Draft migration guard**
   - Confirm AsyncStorage migration flag resets correctly; add developer command to clear for testing.
3. **Feed & preview alignment**
   - Ensure recipe modal, preview screen, and feed use consistent types (no missing prompt/description).
4. **Image generation (optional)**
   - Decide whether to disable or ship; if disabled, add UI explanation. If enabled, confirm pipeline handles absence gracefully.
5. **UX polish**
   - Loading states and error surfaces for create/publish flows.

**Exit Criteria**
- Documented E2E walkthrough with screenshots.
- No console errors during core loop interaction.
- Migration telemetry shows accurate stats (migrated/sanitized/quarantined).

### Phase 1.5 – Manual Creation & Remix Revival
**Goals**
- Complement AI generation with a manual builder and restore remix functionality end-to-end.

**Key Tasks**
1. **Manual recipe creation**
   - Add manual entry option within `app/(tabs)/create.tsx` with a branded interstitial modal to choose AI vs manual.
   - Build rich ingredient/step editors with validation and ensure preview/publish parity with AI recipes.
2. **Draft handling**
   - Persist manual drafts locally and migrate them using the same pipeline as AI drafts.
3. **Remix functionality**
   - Audit remix services (`services/recipes.ts`, `components/recipe/RemixModal.tsx`) and Supabase relations.
   - Ensure remixing creates linked records, updates counts, and displays attribution in feed/profile.
4. **UX & analytics**
   - Add telemetry for manual flow uptake and remix conversions; include QA scripts in `/qa-evidence`.
5. **Account management polish**
   - Expose password reset entry point in UI and ensure email link opens the new screen.
   - Verify account deletion or document limitation (edge function requirement) for transparency.

**Exit Criteria**
- Manual creation flow passes E2E QA, including validation, preview, and publish.
- Remix button leads to a published remix with proper linkage and UI callouts.

### Phase 2 – Social & Discovery Polish
**Goals**
- Validate secondary flows that keep users engaged and ensure detail views are reliable.

**Key Tasks**
1. **Likes & saves**
   - Test creation and deletion of likes/saves from feed and recipe modal; ensure counts update.
2. **Profile stats**
   - Verify `useRecipeCounts` and profile counts match actual data; add telemetry on mismatches.
3. **Search**
   - Run targeted searches and ensure results align with filters. Revisit Supabase RPC if needed.
4. **Pagination**
   - Confirm infinite scroll or pagination boundaries on feed/profile so duplicates or gaps do not occur.
5. **Notifications tab**
   - If in-app list is kept, ensure data loads; else hide tab for MVP.
6. **Comment system**
   - Validate posting, deleting, and viewing comments across devices; ensure moderation guardrails.
7. **Follow mechanics**
   - Confirm follow/unfollow updates counts, surfaces follower recipes in feed, and triggers notifications.
8. **Recipe utilities**
   - Audit recipe detail actions (share/export placeholders, copy link) and ensure they are functional or hidden.

**Exit Criteria**
- Acceptance notes in `/qa-evidence` confirming social features.
- Bugs triaged or deferred with clear rationale.

### Phase 2.5 – Delight & Virality Enhancements
**Goals**
- Increase retention and organic growth through shareable experiences.

**Key Tasks**
1. **Sharing/export**
   - Implement native share sheet from recipe modal and feed cards; add export to Markdown/PDF.
2. **Branded share cards**
   - Generate image-based share cards (e.g., via Canvas or static template) highlighting recipe title, author, and CTA.
3. **Trend surfacing**
   - Build lightweight “Trending” or “Hot Now” section based on likes/remixes/saves.
4. **Referral hooks**
   - Add invite/referral entry point (even if waitlist) with telemetry tracking.
5. **Retention nudges**
   - In-app banners or notifications encouraging users to finish drafts, try manual mode, or remix popular dishes.

**Exit Criteria**
- Share/export flows feel native and reliable in QA.
- Analytics capture share/referral interactions for future optimization.

### Phase 3 – Reliability & Release Readiness
**Goals**
- Add observability, release automation, and QA rigor.

**Key Tasks**
1. **Monitoring**
   - Configure Sentry DSN in env; integrate breadcrumb/exception capture in key screens.
   - Expand `utils/telemetry.ts` to emit summary events (create success/failure, migration outcomes).
2. **Analytics**
   - Instrument minimal analytics (e.g., Supabase logging or Segment placeholder) for core funnel.
3. **Testing**
   - Add smoke test script (e.g., Detox or headless sequence) to validate login + recipe creation.
4. **Release process**
   - Document build steps, environment setup, migration order (`SUPABASE_SETUP_INSTRUCTIONS.md`), and rollback plan.
5. **App Store prep**
   - Collect assets (icon, screenshots from existing `qa-evidence/screenshots`) and create release checklist.

**Exit Criteria**
- Monitoring dashboards live; errors reach triage channel.
- Automated smoke tests run in CI or pre-release pipeline.
- Release checklist stored in `/docs` with sign-off steps.

### Phase 4 – Launch & Support
**Goals**
- Execute iOS launch and set up post-release support rhythm.

**Key Tasks**
1. **Final QA pass**
   - Run regression checklist on release candidate build.
2. **App Store submission**
   - Package release build, upload via Transporter, submit metadata.
3. **Support plan**
   - Establish on-call/lightweight support rotation, incident logging, and bug triage cadence.
4. **Post-launch metrics**
   - Monitor adoption and error rates; prepare hotfix guidelines.

**Exit Criteria**
- App approved in TestFlight/App Store.
- Support playbook shared with stakeholders.
- First post-launch report sent within two weeks of release.

## 8. Cross-Cutting Tracks

### Security & Infrastructure
- Keep secrets out of repo; rely on env vars + secure storage.
- Service-role keys restricted to server functions/scripts.
- Review storage buckets for public vs private needs; consider moving avatars to private + signed URLs post-MVP.

### QA & Observability
- Maintain `/qa-evidence` with dated test reports.
- Add “migration status” toggles in diagnostics screen (`app/diagnostics.tsx`) for internal verification.
- Capture telemetry payloads for recipe creation failures and surface in debug tools.

### Documentation & Knowledge
- Keep `docs/security-hardening-plan.2025-01-17.md` and this plan in sync.
- Archive stale `/temp` files once superseded by permanent docs.
- Create `docs/release-checklist.md` and `docs/runbooks/migrations.md` during Phase 3.

## 9. Testing Strategy
- **Unit/lightweight tests**: Start with validation helpers (e.g., `sanitizeRecipe`, `validateRecipe`) and store logic.
- **Integration QA**: Manual scenarios logged in Markdown. Consider Detox for core flows once stable.
- **Monitoring validation**: Simulate errors to confirm Sentry capture; ensure telemetry dashboards reflect expected events.

## 10. References
- Migration analysis: `temp/MIGRATION_FAILURE_ANALYSIS.2025-01-17.md`
- Security hardening: `docs/security-hardening-plan.2025-01-17.md`
- Supabase migrations: `supabase/migrations/`
- Core stores/services: `stores/recipeStore.ts`, `services/recipes.ts`, `services/recipeGeneration.ts`
- UI entry points: `app/auth.tsx`, `app/(tabs)/create.tsx`, `app/recipe-preview.tsx`, `app/(tabs)/profile.tsx`
