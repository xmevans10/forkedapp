# LAUNCHSPRINT.md

Project Overview:
Forked is an Expo 54 React Native app that helps people generate AI-personalized recipes and hero images. The mobile client orchestrates Supabase RPCs for drafting recipes, a Flux-based image generator for plating shots, and Superwall to convert heavy users into paid "Forked Pro" subscribers. Users get a limited number of generations (tracked by Supabase functions) before the `upgrade_pro` paywall gates further usage, so delivering a reliable quota + paywall loop is the core launch objective.

Key Tech Stack:
- Expo 54 / React Native 0.81 with Expo Router 6, TypeScript paths, and NativeWind for theming.
- Zustand stores plus Supabase JS (auth, Postgres RPCs, edge functions) for data/state synchronization.
- Expo Superwall SDK for StoreKit-native purchases and entitlement syncing back into Supabase quotas.
- Flux image generation (via Supabase edge functions + bot automation) and Google Generative AI for text flows.
- React Native Reanimated, FlashList, Skia, and Expo service modules (Notifications, Haptics, SecureStore) to deliver a high-fidelity client experience.
- Jest + Testing Library for unit tests, plus Supabase CLI + pg functions for backend validation.

Environment Setup (The Truth):
1. Install dependencies with `npm install` (or `yarn install`) so Expo, NativeWind, and Supabase clients match the lockfile.
2. Create a `.env` (or update your shell) with:
   - `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`
   - `EXPO_PUBLIC_SUPERWALL_API_KEY`
   - `EXPO_PUBLIC_APPLE_SERVICES_ID` (defaults to `com.forked.app.auth`)
   - `EXPO_PUBLIC_SENTRY_DSN` plus any Mixpanel/Amplitude keys once analytics is wired.
3. For native builds, run `npx expo prebuild` when dependencies change, then `npx pod-install ios` (or `cd ios && pod install`) before `npm run ios`. Android uses `npm run android` after ensuring Java 17 and Android Studio SDKs are installed.
4. Start Supabase locally (`supabase start`) if you need Edge Functions/SQL locally, or point `.env` at the shared dev project. Deploy/serve functions with `supabase functions serve process-generation-jobs` and `supabase functions serve bot-recipe-poster` during development.
5. Superwall requires a published `upgrade_pro` placement tied to the App Store product ID; confirm this in dashboard.superwall.com and keep the API key in `app.config.ts`.
6. For testing, set `SUPABASE_TEST_URL`/`SUPABASE_TEST_ANON_KEY` before running `npm test -- services/__tests__/recipes.test.ts`. Jest relies on `jest.setup.ts`, so keep mocks JSX-free unless you convert the file to `.tsx`.
7. Launch Metro with `npx expo start --dev-client` so dev builds share the same bundle as production, and run `npm run smoke-test`/`npm run lint` before opening PRs.

The Launch Roadmap:
| Phase | Task | Source | Priority |
| --- | --- | --- | --- |
| Phase 1: Critical Fixes | Design + publish the `upgrade_pro` Superwall placement that the hook expects | hooks/useRecipeGenerationFlow.ts:63 | High |
| Phase 1: Critical Fixes | Implement Flux image job handling inside `process-generation-jobs` so queued jobs succeed | supabase/functions/process-generation-jobs/index.ts:130 | High |
| Phase 2: Core Systems Hardening | Rebuild onboarding integration tests with robust Supabase/Auth mocks | __tests__/onboarding.test.tsx:2 | Medium |
| Phase 2: Core Systems Hardening | Return viewer-specific `is_liked` metadata in `getFollowingFeed` | services/recipes.ts:696 | Medium |
| Phase 2: Core Systems Hardening | Return viewer-specific `is_saved` metadata in `getFollowingFeed` | services/recipes.ts:697 | Medium |
| Phase 2: Core Systems Hardening | Add Supabase-backed duplicate-client-id test coverage for `insertDraftRecipe` | services/__tests__/recipes.test.ts:8 | Medium |
| Phase 2: Core Systems Hardening | Add Supabase-backed happy-path test coverage for `insertDraftRecipe` | services/__tests__/recipes.test.ts:28 | Medium |

Known Technical Debt & Risks:
- `hooks/useRecipeGenerationFlow.ts:63` shows the Superwall placement still lacks a real template (and copy); without it, no upgrade funnel exists.
- `supabase/functions/process-generation-jobs/index.ts:130` still returns placeholders for Flux image jobs, meaning the queue cannot fulfill requests and quotas get stuck until this worker is implemented.
- `__tests__/onboarding.test.tsx:2` remains skipped, so onboarding regressions can reach production unnoticed.
- `services/recipes.ts:696-697` always return `is_liked`/`is_saved` as false, so engagement CTAs misrepresent state and may confuse users.
- `services/__tests__/recipes.test.ts:8-37` have only placeholder expectations, so Supabase schema changes to drafts can silently break recipe publishing.
