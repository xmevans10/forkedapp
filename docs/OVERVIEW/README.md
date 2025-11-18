# Forked Documentation Portal

> **Purpose**: This document consolidates the entire codebase knowledge surface so engineers, PMs, and reliability responders can find the right deep-dive quickly. Each section links directly to source files and supporting docs so it stays grounded in the current implementation.

## Table of Contents
1. [Product & Architecture Snapshot](#product--architecture-snapshot)
2. [Major Feature Systems](#major-feature-systems)
   - [AI Recipe & Image Generation](#ai-recipe--image-generation)
   - [Cookbook, Drafts, and Remix](#cookbook-drafts-and-remix)
   - [Comments, Mentions, and Social Graph](#comments-mentions-and-social-graph)
   - [Quota, Paywalls, and Usage Surfaces](#quota-paywalls-and-usage-surfaces)
   - [Notifications](#notifications)
3. [State, Data, and Backend Contracts](#state-data-and-backend-contracts)
4. [Automation & Scheduled Bots](#automation--scheduled-bots)
5. [Operational Readiness](#operational-readiness)
6. [Testing & Quality Gates](#testing--quality-gates)
7. [Doc Map & Runbooks](#doc-map--runbooks)

---

## Product & Architecture Snapshot
- **Customer promise**: Forked is a mobile-first recipe network where people generate dishes with AI, remix community creations, and share them socially.
- **Runtime stack**: Expo 54 / React Native 0.81, file-based routing via `expo-router`, Zustand stores with SecureStore/AsyncStorage persistence, Supabase for auth/data/storage/realtime, Gemini + BFL Flux for AI routed through Supabase Edge Functions, and Stripe for paid tiers (`docs/OVERVIEW/PROJECT_CHEATSHEET.md`).
- **App entry**: `app/_layout.tsx` wraps the stack with `SuperwallProvider`, Theme/SafeArea providers, biometric re-lock, NetInfo-driven sync, and error boundary coverage. Navigation is segmented into `(tabs)` plus modal routes (recipe preview, onboarding, diagnostics, etc.).
- **State graph**: `stores/authStore.ts`, `stores/recipeStore.ts`, `stores/notificationStore.ts`, `stores/socialStore.ts` plus feature slices in `stores/recipe/slices/*`. Derived hooks live in `hooks/useDrafts.ts`, `hooks/useRecipeCounts.ts`, `hooks/useQuotaState.ts`, etc. Full breakdown: `docs/OVERVIEW/sections/state-and-data.md`.

## Major Feature Systems

### AI Recipe & Image Generation
- **Flow**: `app/(tabs)/create.tsx` drives AI or manual generation through `components/create/AIRecipeForm.tsx` and `components/create/TrendingRecipes.tsx`. When users submit prompts, `stores/recipeStore.ts` orchestrates `services/recipeGeneration.ts` -> `services/gemini.ts` -> Supabase Edge Function `ai-generate-text`, sanitises results, and logs usage via `services/billing.ts`.
- **Image pipeline**: `services/flux.ts` now calls Edge Function `ai-generate-image`, so BFL credentials never ship to the client. Signed URLs are uploaded to Supabase storage via `downloadAndStoreImage`, and fallback telemetry is recorded if Flux skips generation.
- **Prompt hygiene**: `utils/security.ts` scrubs input, blocks injections, and enforces dietary/vocabulary constraints. Sanitisation + schema enforcement live in `utils/validation.ts` and `utils/recipe/payload.ts`.
- **Docs & runbooks**: `docs/OVERVIEW/RECIPE_GENERATION_FIX_2025-01-11.md`, `docs/GOOGLE_OAUTH_INSTANT_NAVIGATION.md`, and runbooks under `docs/runbooks/incident-response.md`/`key-rotation.md` for AI key recovery.

### Cookbook, Drafts, and Remix
- **Cookbook UI**: `app/(tabs)/cookbook.tsx` plus `components/cookbook/DraftsSectionEnhanced.tsx` and `SavedSection.tsx` deliver filtering, bulk actions, and remix flows. Local drafts sync to Supabase via `useDrafts`/`recipeStore.processSyncQueue()`.
- **Remixing**: `components/recipe/RemixModal.tsx` builds contextual prompts referencing original recipes before dispatching to `generateRecipeWithImage`.
- **Data contracts**: Drafts + saved recipes come from `services/recipes.ts` (`getDraftRecipes`, `getSavedRecipes`, `publishRecipe`, etc.). Migration guards (`services/supabase.ts`) log if metadata columns are missing.

### Comments, Mentions, and Social Graph
- **UI stack**: `app/recipe/[id].tsx` loads data, while `components/recipe/CommentsModal.tsx`, `CommentList.tsx`, `CommentInput.tsx`, and `MentionAutocomplete.tsx` implement threaded replies, inline composing, and `@username` search.
- **Service layer**: `services/comments.ts` handles top-level comments, replies (`get_recipe_comments` / `get_comment_replies` RPCs), likes, and mention notifications. Schema: `types/database.ts` + migration `supabase/migrations/20251112210326_add_comment_features.sql`.
- **Social graph**: `stores/socialStore.ts` + `services/social.ts` manage follow/unfollow, optimistic updates, and RLS-compliant Supabase writes.
- **Docs**: `COMMENTS_UI_GUIDE.md`, `COMMENTS_QUICK_START.md`, `ENHANCED_COMMENTS_IMPLEMENTATION.md` cover UX decisions, mention formats, and moderation flags.

### Quota, Paywalls, and Usage Surfaces
- **Quota handling**: When quota APIs say a user is out of recipes, the client immediately triggers the Superwall `upgrade_pro` placement—no additional UI surfaces are shown.
- **Authoritative checks**: `services/userQuota.ts` now exclusively uses `supabase.rpc('can_user_generate_recipe')` for gating; image pauses rely on `services/quotaState.ts`. Unlimited/Plus tiers sync through `services/subscriptionState.ts` and Superwall placements defined in `app/_layout.tsx`.
- **Docs**: `docs/OVERVIEW/SUPERWALL_UNLIMITED_SETUP.md`, `docs/TESTING_CHECKLIST_UNLIMITED.md`, `docs/OVERVIEW/NEXT_STEPS_HARDENING.md` outline flows and validation steps.

### Notifications
- **Store & UI**: `stores/notificationStore.ts` hydrates `app/(tabs)/notifications.tsx`, with skeleton states in `components/notifications/NotificationItem.tsx`. A memoized badge in `app/(tabs)/_layout.tsx` reflects `unreadCount`.
- **Back end**: `services/notifications.ts` reads/writes the `notifications` table, enforces preferences, and calls Supabase Edge Functions (`send-push-notification`). RLS migrations (e.g., `20251112090000_notifications_insert_policy.sql`) secure inserts.

## State, Data, and Backend Contracts
- **Stores**: See `docs/OVERVIEW/sections/state-and-data.md` for a matrix of stores, persistence, and selectors.
- **Supabase assets**: Edge Functions in `supabase/functions/` include: `ai-generate-text`, `ai-generate-image`, `bot-recipe-poster`, `create-checkout`, `create-portal`, `stripe-webhook`, `moderate-image`, `recipe-share`, etc. Each function has a companion README or inline comments plus runbooks in `docs/runbooks/`.
- **Migrations**: Key migrations reside under `supabase/migrations/` (metadata columns, quota tables, comment likes, unlimited tiers, notifications RLS, specialized bot users). Always run `supabase db migrate` before shipping new clients.
- **Helpers**: `services/supabase.ts` validates schema health on boot; `utils/offlineStorage.ts` handles offline recipe caching; `lib/logger.ts` standardises structured logging.

## Automation & Scheduled Bots
- **GitHub Actions**: `.github/workflows/bot-recipes-*.yml` trigger five persona bots plus the Forked primary bot every six hours, staggering cron offsets to avoid Supabase throttling. Each workflow issues a curl POST to `bot-recipe-poster?bot_id=<uuid>` using `secrets.EXPO_PUBLIC_SUPABASE_URL`.
- **Scripts**: `scripts/bot-recipe-generator.ts`, `bot-recipe-generator-v2.ts`, `bot-api-server.ts`, `upload-forked-bot-avatar.ts`, and cleanup scripts under `scripts/` reference shared helpers in `scripts/bot-*`. Service-role keys and AI keys live in `.env.local` per `docs/setup/ENVIRONMENT_SETUP.md`.

## Operational Readiness
- **Observability**: `utils/telemetry.ts` enumerates standard event names; `logTelemetry` currently no-ops but is wired for future PostHog ingestion (`docs/telemetry/`). Sentry initialises at boot if `SENTRY_DSN` exists.
- **Security**: OAuth/device security tracked in `docs/SECURITY_TESTING_CHECKLIST.md`, `SECURITY_HARDENING_PROGRESS.md`, and the `GOOGLE_OAUTH_INSTANT_NAVIGATION.md` postmortem. API keys now live exclusively inside Edge Functions.
- **Runbooks**: `docs/runbooks/incident-response.md`, `key-rotation.md`, and `test-users.md` describe escalation, credential rotation, and test account management.
- **Settings**: `app/settings/index.tsx` links to `app/settings/account.tsx`, `security.tsx`, etc. Account screen focuses on basics (sign-out, delete account, help); Security screen controls biometrics + password reset.

## Testing & Quality Gates
- **Unit/integration tests**: `__tests__/` plus feature-specific suites (`app/(tabs)/__tests__`, `stores/__tests__`, `services/__tests__`, `hooks/__tests__`). AsyncStorage utilities live in `__tests__/utils/asyncStorageTestUtils.ts`.
- **Checklists**: `docs/TESTING_CHECKLIST_UNLIMITED.md`, `TEST_CONCERNS_SUMMARY.md`, and `TEST_CRITICALITY_ANALYSIS.md` capture known high-risk flows. `docs/TESTING/` contains scenario-by-scenario guides.
- **CI**: `package.json` scripts (`npm test`, `npm run test:coverage`, `npm run check:imports`, `npm run lint`) back GitHub workflows. The forbidden import checker lives in `scripts/check-forbidden-imports.ts`.

## Doc Map & Runbooks
- **Overview docs**: `docs/OVERVIEW/PROJECT_CHEATSHEET.md` (quick facts), `docs/OVERVIEW/sections/*` (deep dives), `docs/OVERVIEW/BILLING_*`, `docs/OVERVIEW/SUPERWALL_*`.
- **Comments**: `COMMENTS_UI_GUIDE.md`, `COMMENTS_QUICK_START.md`, `ENHANCED_COMMENTS_IMPLEMENTATION.md`.
- **Security & Ops**: `SECURITY_TESTING_CHECKLIST.md`, `SECURITY_HARDENING_PROGRESS.md`, `docs/runbooks/*.md`.
- **Setup**: `docs/setup/ENVIRONMENT_SETUP.md`, `docs/setup/IMPLEMENTATION_SUMMARY.md`, `FYP_*` docs for focused launch plans.
- **Telemetry & Analytics**: `docs/telemetry/` plus `docs/analytics/` for planned instrumentation.

_This README is intended to stay evergreen—when you touch a subsystem, update both the relevant deep-dive doc and the bullets above so this index remains truthful. Use file references (e.g., `services/comments.ts`) so newcomers can jump directly into code._
