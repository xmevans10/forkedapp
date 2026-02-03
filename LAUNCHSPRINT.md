# LAUNCHSPRINT.md

Project Overview:
Forked is an Expo 54 React Native app that helps people generate AI-personalized recipes and hero images. The mobile client orchestrates Supabase RPCs for drafting recipes, a Flux-based image generator for plating shots, and Superwall to convert heavy users into paid "Forked Pro" subscribers. Users get a limited number of generations (tracked by Supabase functions) before the `upgrade_pro` paywall gates further usage, so delivering a reliable quota + paywall loop is the core launch objective.

Key Tech Stack:
- Expo 54 / React Native 0.81 with Expo Router 6, TypeScript paths, and NativeWind for theming.
- Zustand stores plus Supabase JS (auth, Postgres RPCs, edge functions) for data/state synchronization.
- Expo Superwall SDK for StoreKit-native purchases and entitlement syncing back into Supabase quotas.
- Unified job queue for all AI generation (Flux images + Gemini text) with automatic retries and quota enforcement.
- React Native Reanimated, FlashList, Skia, and Expo service modules (Notifications, Haptics, SecureStore) to deliver a high-fidelity client experience.
- Jest + Testing Library for unit tests, plus Supabase CLI + pg functions for backend validation.

Environment Setup (The Truth):
1. Install dependencies with `npm install` (or `yarn install`) so Expo, NativeWind, and Supabase clients match the lockfile.
2. Create a `.env` (or update your shell) with:
   - `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`
   - `EXPO_PUBLIC_SUPERWALL_API_KEY`
   - `EXPO_PUBLIC_APPLE_SERVICES_ID` (defaults to `com.forked.app.auth`)
   - `EXPO_PUBLIC_SENTRY_DSN` plus any Mixpanel/Amplitude keys once analytics is wired.
   - `BFL_API_KEY` so Flux image jobs can run both in the app and in the Supabase worker
3. For native builds, run `npx expo prebuild` when dependencies change, then `npx pod-install ios` (or `cd ios && pod install`) before `npm run ios`. Android uses `npm run android` after ensuring Java 17 and Android Studio SDKs are installed.
4. Start Supabase locally (`supabase start`) if you need Edge Functions/SQL locally, or point `.env` at the shared dev project. Deploy/serve functions with `supabase functions serve process-generation-jobs` and `supabase functions serve bot-recipe-poster` during development.
5. Superwall requires a published `upgrade_pro` placement tied to the App Store product ID; confirm this in dashboard.superwall.com and keep the API key in `app.config.ts`.
6. For testing, set `SUPABASE_TEST_URL`/`SUPABASE_TEST_ANON_KEY` before running `npm test -- services/__tests__/recipes.test.ts`. Jest relies on `jest.setup.ts`, so keep mocks JSX-free unless you convert the file to `.tsx`.
7. Launch Metro with `npx expo start --dev-client` so dev builds share the same bundle as production, and run `npm run smoke-test`/`npm run lint` before opening PRs.

The Launch Roadmap:
| Phase | Task | Source | Priority |
| --- | --- | --- | --- |
| Phase 1: Critical Fixes | ✅ Lock down `recipe-images` storage policies so only the owning UID (or service role) can upload/update/delete files | supabase/migrations/005_create_storage_buckets.sql | P1 |
| Phase 1: Critical Fixes | ✅ Strip Gemini/Flux/API provider secrets from the RN bundle and move diagnostics/seeding to secure Edge Functions | hooks/useDiagnostics.ts / constants/config.ts | P1 |
| Phase 1: Critical Fixes | Design + publish the `upgrade_pro` Superwall placement that the hook expects | hooks/useRecipeGenerationFlow.ts:63 | High |
| Phase 1: Critical Fixes | ✅ Implement Flux image job handling inside `process-generation-jobs` so queued jobs succeed | supabase/functions/process-generation-jobs/index.ts | High |
| Phase 2: Core Systems Hardening | ✅ Rebuild onboarding integration tests with robust Supabase/Auth mocks | __tests__/onboarding.test.tsx | Medium |
| Phase 2: Core Systems Hardening | ✅ Return viewer-specific `is_liked` metadata in `getFollowingFeed` | services/recipes.ts | Medium |
| Phase 2: Core Systems Hardening | ✅ Return viewer-specific `is_saved` metadata in `getFollowingFeed` | services/recipes.ts:697 | Medium |
| Phase 2: Core Systems Hardening | ✅ Add Supabase-backed duplicate-client-id test coverage for `insertDraftRecipe` | services/__tests__/recipes.test.ts:8 | Medium |
| Phase 2: Core Systems Hardening | ✅ Add Supabase-backed happy-path test coverage for `insertDraftRecipe` | services/__tests__/recipes.test.ts:28 | Medium |

Known Technical Debt & Risks:
- `hooks/useRecipeGenerationFlow.ts:63` shows the Superwall placement still lacks a real template (and copy); without it, no upgrade funnel exists.
- All AI generation (text + images) now uses the unified job queue with proper retry logic, quota enforcement, and lease management. Image jobs are processed by `process-generation-jobs` worker with Flux API integration.
- `services/recipes.ts` and `services/recipes/feed.ts` now read viewer saves/likes, so any future schema tweak must continue returning `likes.user_id`/`saves.user_id` or the metadata will regress.
- `services/__tests__/recipes.test.ts` exercises duplicate `clientTempId` and happy-path inserts; keep Supabase integration creds wired in CI so the coverage actually runs.

## P1 Implementation Notes

- **Recipe image policies** – Completed in `supabase/migrations/20251128090000_lockdown_recipe_images_policies.sql`. Authenticated users can now only mutate objects inside their own folder while edge functions continue to use the service-role bypass.
- **Secret leakage hardening** – Completed by removing provider keys from `constants/config.ts`, adding the `diagnostics-env-status` edge function, and updating diagnostics UI to read boolean status flags. No private AI or push credentials ship with the app bundle anymore.
- **Outstanding launch blocker** – Only remaining High priority item is Superwall setup (`upgrade_pro` placement and pricing copy). Everything else on the launch board has shipped.

## Latest Verification Snapshot

- ✅ **Onboarding + Auth suites green** — `__tests__/onboarding.test.tsx` and `stores/__tests__/authStore.test.ts` both passed (19 tests in 23.47 s), validating onboarding routing, schema health checks, secure storage integrations, OAuth flows, and subscription-sync error handling. Console noise is expected from schema failure + subscription mock tests.
- ✅ **Recipe feed metadata hardened** — `services/recipes.ts` and `services/recipes/feed.ts` now derive `is_saved` from viewer-specific saves, and accompanying Jest coverage asserts true/false cases. Both liked/saved indicators are accurate in follow feeds.
- ✅ **Unified AI generation pipeline** — All generation (text + images) uses job queue with automatic retries, quota enforcement after success, and shared polling helpers. `process-generation-jobs` fully implements Flux API calls, image storage, and Gemini text generation.
- ✅ **insertDraftRecipe regression tests** — `services/__tests__/recipes.test.ts` now covers duplicate `clientTempId` handling and the happy path with sanitization, ensuring the RPC dedupes correctly and enforces server-side constraints.
