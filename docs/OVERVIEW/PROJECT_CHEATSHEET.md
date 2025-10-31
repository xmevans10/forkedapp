# Project Overview
Forked is a mobile-first recipe platform where people generate, remix, and share dishes with help from AI. The Expo-managed React Native app uses file-based routing (Expo Router), Zustand for state, Supabase for auth/data/storage, and Gemini + Black Forest Labs Flux for AI text and imagery. Bot automation and Supabase Edge Functions extend the experience for scheduled recipe posting and paid subscriptions.

- Tech stack: TypeScript, Expo 54 / React Native 0.81, Zustand, Supabase, Google Gemini, BFL Flux, NativeWind/Tailwind, Jest. **✅ RECENT**: Verbose logging cleaned up across 16 files - production builds now have clean console output.
- Key libraries: `expo-router`, `@google/generative-ai`, `@supabase/supabase-js`, `@shopify/flash-list`, `@react-native-google-signin/google-signin`, `expo-image`, `expo-image-picker`, `expo-image-manipulator`.
- Tooling: Metro + NativeWind transformer, strict TS config, ts-node scripts for bots/maintenance, extensive Supabase migrations/functions.

| Area | Path | Role |
| --- | --- | --- |
| App screens | `app/` | Expo Router routes (tabs, modals, stacks). |
| Shared UI | `components/` | Design system primitives and feature widgets. |
| State | `stores/` | Zustand stores for auth, recipes, notifications, social. |
| Services | `services/` | Supabase client, AI integrations, billing/quota helpers. |
| Helpers | `hooks/`, `constants/`, `utils/`, `contexts/` | Derived data, design tokens, validation, theme provider. |
| Backend assets | `supabase/` | Edge Functions (Stripe/bot) + SQL migrations expected by the app. |
| Automation | `scripts/` | ts-node utilities (bot generator/server, cleanup, quota management). |
| QA & Docs | `docs/`, `qa-evidence/` | Project guides, setup notes, manual QA artefacts. |

More: [Repo Structure](sections/repo-structure.md)

# How to Run & Build (for Humans)
- **Prereqs**: Node 18+, npm, Expo CLI (`npx expo`), Android/iOS tooling (Android Studio, Xcode 15), Supabase project with migrations, and API keys (Gemini, Flux, Stripe, Google OAuth). Create `.env.local` with required secrets (see below).
- **Install & run**: `npm install` then `npx expo start` (choose iOS/Android/web from dev menu). Native builds: `npx expo run:ios` / `npx expo run:android`.
- **Testing**: `npm test` for full Jest suite; `npm run test:watch` for watch mode; `npm run test:quota` for quota-specific tests. `npm run check:imports` blocks deprecated imports.
- **Automation**:
  - `npm run bot:post` / `bot:post-v2` generate and post recipes as the bot user (needs Supabase service key + AI keys).
  - `npm run bot:server` exposes a lightweight HTTP server for bot interactions.
  - `npm run deploy:bot-function` deploys the Supabase Edge Function (`bot-recipe-poster`) for cron jobs.

Details: [Build & Config](sections/build-and-config.md)

# High-Level Architecture
```mermaid
graph LR
  App[(App Screens)]
  Nav[Expo Router]
  Components[UI Components]
  Stores[Zustand Stores]
  Services[Service Layer]
  Supabase[(Supabase DB + Edge)]
  AI[(Gemini & Flux APIs)]
  Stripe[(Stripe Edge Functions)]
  Contexts[Theme Provider]
  Utils[Utilities]
  Constants[Constants/Tokens]

  App --> Nav
  App --> Components
  App --> Stores
  App --> Contexts
  Components --> Utils
  Components --> Constants
  Stores --> Services
  Stores --> Utils
  Services --> Supabase
  Services --> AI
  Services --> Stripe
  Services --> Utils
  Contexts --> Constants
```

```mermaid
sequenceDiagram
  participant UI as UI
  participant Store as Zustand Store
  participant Service as Service Layer
  participant AI as Gemini/Flux
  participant Supabase as Supabase/Edge

  UI->>Store: dispatch(action)
  Store->>Service: invoke(generate/save/follow)
  Service->>AI: request recipe/image
  AI-->>Service: recipe JSON / image URL
  Service->>Supabase: RPC insert/update/query
  Supabase-->>Service: rows / success / error
  Service-->>Store: resolve with data or error
  Store-->>UI: update via hook selector
```

```mermaid
flowchart LR
  Gate{Auth Guard}
  Auth[/auth/]
  Tabs((Tabs))
  Home[/ (tabs)/index /]
  Cookbook[/ (tabs)/cookbook /]
  Create[/ (tabs)/create /]
  Notifs[/ (tabs)/notifications /]
  Profile[/ (tabs)/profile /]
  Preview[/recipe-preview/]
  Detail[/recipe/[id]/]
  Generating[/generating/]
  Settings[/settings/index/]
  Diagnostics[/diagnostics/]
  Account[/settings/account/]
  Prefs[/settings/preferences/]
  Security[/settings/security/]
  Support[/settings/support/]
  About[/settings/about/]
  Follow[/followers-following/[userId]/]
  OtherProfile[/user/[username]/]
  Search[/searchresults/]
  Reset[/reset-password/]

  Gate -->|Signed out| Auth
  Gate -->|Signed in| Tabs
  Tabs --> Home & Cookbook & Create & Notifs & Profile
  Home --> Detail
  Cookbook --> Detail
  Create --> Generating
  Generating --> Detail
  Detail --> Preview
  Detail --> OtherProfile
  Profile --> Settings
  Profile --> Follow
  Settings --> Account & Prefs & Security & Support & About & Diagnostics
  Home --> Search
  Auth --> Reset
```

# App(s) & Entry Points

| App | Purpose | Entry files | Platform specifics | Build flags |
| --- | --- | --- | --- | --- |
| Forked mobile app | AI-assisted recipe creation, remixing, social feed. | [`index.ts`](../index.ts) → [`app/_layout.tsx`](../app/_layout.tsx) → [`app/(tabs)/_layout.tsx`](../app/(tabs)/_layout.tsx) | Expo managed workflow, new architecture enabled, Google/Apple OAuth schemes configured. | `app.config.ts` enables `experiments.tsconfigPaths`, sets deep link schemes, flags edge-to-edge on Android, `RCTNewArchEnabled` on iOS. |

Dive deeper: [Apps & Entry Points](sections/apps-and-entrypoints.md)

# Packages & Modules (Monorepo)

| Package | Path | Purpose | Main exports | Depends on | Used by |
| --- | --- | --- | --- | --- | --- |
| App Screens | `app/` | Route components for tabs, modals, stacks. | Screen-level components (Home, Create, Detail, Settings, Diagnostics). | Components, stores, services, contexts. | End-user UI. |
| Design System | `components/base/` | Primitives (Text, Button, Input, Skeleton, etc.). | Base components and skeleton loaders. | Theme context, constants. | Screens & feature components. |
| Recipe UI | `components/recipe/` | Feature widgets for recipe browsing/modification. | `RecipeCard`, `RecipeModal`, `RemixModal`, skeletons. | Base components, hooks, utilities. | Feed, cookbook, detail, modals. |
| Create UI | `components/create/` | AI/manual creation helpers. | `AIRecipeForm`, `ManualRecipeForm`, `ExampleChips`, `TrendingRecipes`. | Base components, stores. | Create screen. |
| Auth UI | `components/auth/` | OAuth + email auth controls. | `GoogleButton`, `AppleButton`, `EmailAuthForm`. | Base components. | `/auth` screen. |
| Notifications/Search | `components/notifications/`, `components/search/` | Inbox row + search modal. | `NotificationItem`, `SearchModal`. | Base components, services. | Notifications tab, search modal. |
| Stores | `stores/` | Zustand state containers. | `useAuthStore`, `useRecipeStore`, `useNotificationStore`, `useSocialStore`. | Services, utils, AsyncStorage/SecureStore. | Screens/hooks. |
| Services | `services/` | Supabase + AI + billing logic. | `supabase`, `auth`, `recipes`, `recipeGeneration`, `quotaState`, `billing`, etc. | Supabase JS, Gemini, Flux, Stripe Edge Functions. | Stores, scripts, diagnostics. |
| Hooks | `hooks/` | Derived data and animation helpers. | `useDrafts`, `useRecipeCounts`, `useQuotaState`, `useRecipeAnimations`. | Stores, services. | Screens/components. |
| Constants | `constants/` | Config, tokens, prompt lists. | `config`, `colors`, `randomPrompts`, etc. | — | Components, services, scripts. |
| Utils | `utils/` | Analytics, validation, migration, offline storage, telemetry. | `RecipeAnalytics`, `sanitizeRecipe`, `logTelemetry`, etc. | Zod, AsyncStorage, fetch. | Services, stores, scripts. |
| Contexts | `contexts/` | Theme provider/hook. | `ThemeProvider`, `useTheme`. | SecureStore, Appearance API. | `_layout`, components. |
| Supabase Assets | `supabase/` | Edge Functions & migrations powering backend features. | `bot-recipe-poster`, `create-checkout`, `create-portal`, `stripe-webhook`, 20+ migrations. | Deno, Stripe SDK. | Backend deployment. |
| Scripts | `scripts/` | ts-node automation & maintenance. | Bot generators/server, forbidden-import check, cleanup/quota scripts. | ts-node, Supabase JS, Google AI. | CI, cron jobs, DevOps. |

# Feature Map

| Feature | Primary screens/components | Routes | State slices | API/services | Key files |
| --- | --- | --- | --- | --- | --- |
| Home feed & discovery | `FeedScreen`, `RecipeCard`, `SearchModal`, `RemixModal`, `ExampleChips` | `/(tabs)/index`, `/recipe/[id]`, `/searchresults` | `recipeStore`, `notificationStore` | `get_recipe_feed`, `getFollowingFeed`, `likeRecipe`, `saveRecipe`, `searchRecipes`, `RecipeAnalytics` | [`app/(tabs)/index.tsx`](../app/(tabs)/index.tsx), [`services/recipes.ts`](../services/recipes.ts), [`utils/analytics.ts`](../utils/analytics.ts) |
| AI & manual creation | `CreateScreen`, `AIRecipeForm`, `ExampleChips`, `ManualRecipeForm`, `GeneratingModal`, `RecipePreviewScreen` | `/(tabs)/create`, `/generating`, `/recipe-preview` | `recipeStore` | `generateRecipe`, `generateRecipeImageWithFlux`, `insertDraftRecipe`, quota helpers | [`app/(tabs)/create.tsx`](../app/(tabs)/create.tsx), [`services/recipeGeneration.ts`](../services/recipeGeneration.ts) |
| Cookbook & drafts | `CookbookScreen`, `RecipeCard`, `BannerNotification` | `/(tabs)/cookbook` | `recipeStore`, `useDrafts`, `useRecipeCounts` | `getDraftRecipes`, `getUserRecipes`, `publishRecipe`, `deleteRecipe` | [`app/(tabs)/cookbook.tsx`](../app/(tabs)/cookbook.tsx) |
| Recipe detail & comments | `RecipeDetailScreen`, `RecipeModal`, `CommentList`, `ServingsScaler`, `CookingStepperSheet` | `/recipe/[id]` | `recipeStore`, `authStore` | `getRecipeById`, `getRecipeComments`, `createComment`, `updateRecipe`, `likeRecipe`, `saveRecipe` | [`app/recipe/[id].tsx`](../app/recipe/%5Bid%5D.tsx) |
| Notifications | `NotificationsScreen`, `NotificationItem`, `EmptyState`, `ErrorState` | `/(tabs)/notifications` | `notificationStore` | `getNotifications`, `getUnreadNotificationCount`, `markAllNotificationsAsRead`, `deleteNotification` | [`app/(tabs)/notifications.tsx`](../app/(tabs)/notifications.tsx) |
| Profile & stats | `ProfileScreen`, `RecipeGridItem`, `Skeleton`, `useRecipeCounts` | `/(tabs)/profile` | `authStore`, `recipeStore`, `socialStore` | `getUserStats`, `supabase.from('recipes')`, `getUserLikedRecipes` | [`app/(tabs)/profile.tsx`](../app/(tabs)/profile.tsx) |
| Social graph | `UserProfileScreen`, `FollowersFollowingScreen`, `RecipeGridItem` | `/user/[username]`, `/followers-following/[userId]` | `socialStore`, `recipeStore` (likes/saves) | `getUserByUsername`, `getFollowers`, `getFollowing`, `followUser`, `unfollowUser` | [`app/user/[username].tsx`](../app/user/%5Busername%5D.tsx), [`services/social.ts`](../services/social.ts) |
| Settings & diagnostics | Settings stack screens, `DiagnosticsScreen`, `EmailAuthForm` | `/settings/*`, `/diagnostics`, `/reset-password`, `/edit-profile` | `authStore`, `ThemeProvider` | `updateProfile`, `updatePassword`, `deleteAccount`, diagnostics helpers | [`app/settings/index.tsx`](../app/settings/index.tsx), [`app/diagnostics.tsx`](../app/diagnostics.tsx) |
| Bot & automation (scripts) | `bot-recipe-generator.ts`, `bot-recipe-generator-v2.ts`, `bot-api-server.ts` | CLI/HTTP (outside app) | — | Supabase service role, Gemini, Flux | [`scripts/`](../scripts) |

# Component Catalog (Top 50 by importance)

| Component (path) | Props (summary) | Where used | Notes |
| --- | --- | --- | --- |
| `Text` (`components/base/Text.tsx`) | `size`, `weight`, `lowercase`, `color` | Everywhere | DM Sans typography with enforced line heights. |
| `Button` (`components/base/Button.tsx`) | `variant`, `size`, `loading`, icon slots | Forms, modals, settings | Animated press feedback, accessible labels. |
| `Input` (`components/base/Input.tsx`) | `label`, `error`, icon slots, secure toggle | Auth, settings, forms | Consistent layout, optional helper text. |
| `TextArea` (`components/base/TextArea.tsx`) | `maxLength`, `showCounter`, child actions | AI prompt, manual forms | Hosts inline buttons (e.g., “create recipe”). |
| `Card` (`components/base/Card.tsx`) | `padding`, `onPress`, `style` | Settings, recipe lists | Theme-aware surface with shadow. |
| `Avatar` (`components/base/Avatar.tsx`) | `size`, `uri`, `fallbackText` | Profiles, notifications, comments | Supports border/shadow toggles. |
| `Badge` (`components/base/Badge.tsx`) | `count` | Tab bar, notifications button | Displays `99+` cap. |
| `BannerNotification` (`components/base/BannerNotification.tsx`) | `type`, `message`, `onClose` | Create/cookbook banners | Friendly inline alerts. |
| `Divider` (`components/base/Divider.tsx`) | `inset`, `style` | Lists, modals | Uses theme border colour. |
| `EmptyState` (`components/base/EmptyState.tsx`) | `icon`, `title`, `description`, CTA | Feed, cookbook, notifications | Friendly messaging for empty views. |
| `ErrorState` (`components/base/ErrorState.tsx`) | `title`, `description`, `actionLabel` | Notifications, diagnostics | Reusable fallback with retry. |
| `OptimizedImage` (`components/base/OptimizedImage.tsx`) | `uri`, `size`, `style` | Recipe cards/detail | Wraps `expo-image` with Supabase CDN transforms. |
| `Skeleton` (`components/base/Skeleton.tsx`) | `width`, `height`, `radius` | Profile stats, loading lists | Simple shimmer block. |
| `SkeletonLoader` (`components/base/SkeletonLoader.tsx`) | `width`, `height`, `animationDuration` | Lists, buttons | Provides `RecipeCardSkeleton`, `GeneratingSkeleton`. |
| `ProgressiveRecipeSkeleton` (`components/base/ProgressiveRecipeSkeleton.tsx`) | `style` | Recipe detail | Multi-stage skeleton mimicking final layout. |
| `Spinner` (`components/base/Spinner.tsx`) | `size`, `color` | Loading spinners across screens | Wraps RN ActivityIndicator. |
| `SearchBar` (`components/base/SearchBar.tsx`) | `value`, `onChangeDebounced`, `placeholder`, `onCancel` | Feed header, search modal | Debounced text input with clear button. |
| `ComboBox` (`components/base/ComboBox.tsx`) | `label`, `value`, `presets`, `allowCustom` | Metadata selectors, image styles | Renders modal list with radio options. |
| `TagInput` (`components/base/TagInput.tsx`) | `tags`, `onAdd`, `onRemove`, `placeholder` | Manual recipe metadata | Handles freeform tag creation. |
| `ErrorBoundary` (`components/base/ErrorBoundary.tsx`) | `children` | `_layout.tsx` | Catches render errors, shows fallback. |
| `RecipeCard` (`components/recipe/RecipeCard.tsx`) | `recipe`, `variant`, `onLike`, `onSave`, `onShare` | Feed, cookbook, trending | Animated entry, actions, metadata chips. |
| `RecipeGridItem` (`components/recipe/RecipeGridItem.tsx`) | `recipe`, `onPress`, `size`, `showOverlay` | Profile grid, cookbook | Square tile layout with overlays. |
| `RecipeModal` (`components/recipe/RecipeModal.tsx`) | `recipe`, `isOpen`, `onClose`, `onRemix` | Modal detail view | Includes comments tab, cooking stepper, animations. |
| `CommentList` (`components/recipe/CommentList.tsx`) | `comments`, `onDelete`, `isLoading` | Recipe detail | Renders threaded comments with avatars. |
| `CommentInput` (`components/recipe/CommentInput.tsx`) | `value`, `onChange`, `onSubmit`, `isSubmitting` | Recipe detail | Share/comment composer. |
| `GeneratingModal` (`components/recipe/GeneratingModal.tsx`) | `visible`, `progress`, `step`, `onCancel` | Create flow overlay | Progress indicator with animations. |
| `RemixModal` (`components/recipe/RemixModal.tsx`) | `visible`, `recipe`, `onSubmit` | Feed, cookbook, detail | Collects remix instructions and triggers generation. |
| `MetadataChip` (`components/recipe/MetadataChip.tsx`) | `label`, `icon`, `variant` | Recipe metadata row | Colour-coded chips for meal/spice/course. |
| `ServingsScaler` (`components/recipe/ServingsScaler.tsx`) | `servings`, `onChange` | Recipe detail | Adjusts servings with quick multipliers. |
| `CookingStepperSheet` (`components/recipe/CookingStepperSheet.tsx`) | `steps`, `checkedSteps`, `onToggle` | Cooking mode | Tracks progress through recipe steps. |
| `DifficultyDots` (`components/recipe/DifficultyDots.tsx`) | `difficulty` | Recipe metadata | Renders difficulty visual (1–3). |
| `RecipeCardSkeleton` (`components/recipe/RecipeCardSkeleton.tsx`) | `style` | Feed loading | Prebuilt skeleton layout for cards. |
| `RecipeSkeletonLoader` (`components/recipe/RecipeSkeletonLoader.tsx`) | `style` | Recipe detail loading | Shimmer placeholders for detail layout. |
| `AIRecipeForm` (`components/create/AIRecipeForm.tsx`) | `onGenerate`, `isGenerating`, `error`, `trendingRecipes` | Create screen | Handles prompt input, image style selection, validation. |
| `ManualRecipeForm` (`components/create/ManualRecipeForm.tsx`) | `onSaveDraft`, `onPreview`, `isSaving` | Create screen | Complex form for manual entry. |
| `TrendingRecipes` (`components/create/TrendingRecipes.tsx`) | `recipes`, `onSelect` | Create screen | Carousel of popular recipes for inspiration. |
| `EmptyTrending` (`components/create/EmptyTrending.tsx`) | — | Create screen fallback | Friendly message when no trending data. |
| `ExampleChips` (`components/create/ExampleChips.tsx`) | `onSelectExample`, `visible` | Create screen (AI mode) | Animated quick prompts row. |
| `GoogleButton` (`components/auth/GoogleButton.tsx`) | `onPress`, `disabled` | Auth screen | Styled Google OAuth button. |
| `AppleButton` (`components/auth/AppleButton.tsx`) | `onPress`, `disabled` | Auth screen (iOS) | Native Apple sign-in button. |
| `EmailAuthForm` (`components/auth/EmailAuthForm.tsx`) | `onSuccess` | Auth screen | Email/password login & sign-up toggle. |
| `NotificationItem` (`components/notifications/NotificationItem.tsx`) | `notification`, `onPress`, `onMarkAsRead`, `onDelete` | Notifications tab | Handles like/follow/comment/remix notifications. |
| `SearchModal` (`components/search/SearchModal.tsx`) | `isVisible`, `onClose`, `placeholder`, `searchType` | Feed/search | Debounced modal search with FlashList results. |
| `FeedScreen` (`app/(tabs)/index.tsx`) | — | Home tab | Handles feed fetch, filters, modals, infinite scroll. |
| `CreateScreen` (`app/(tabs)/create.tsx`) | — | Create tab | Switches AI/manual modes, trending data, banners. |
| `CookbookScreen` (`app/(tabs)/cookbook.tsx`) | — | Cookbook tab | Manages drafts/published recipes and remix/publish actions. |
| `NotificationsScreen` (`app/(tabs)/notifications.tsx`) | — | Notifications tab | Inbox with mark-all-read and empty/error states. |
| `ProfileScreen` (`app/(tabs)/profile.tsx`) | — | Profile tab | Displays stats, grids, bio, settings entry. |
| `RecipeDetailScreen` (`app/recipe/[id].tsx`) | route param `id` | Recipe detail | Full experience: likes, saves, comments, metadata, edit/delete. |
| `RecipePreviewScreen` (`app/recipe-preview.tsx`) | query param `recipe` | Preview & publish | Final edit before saving recipe to Supabase. |

# State, Data & API
- Zustand stores hold session (`authStore`), recipe/quota state (`recipeStore`), notifications (`notificationStore`), and follows (`socialStore`), with persistence in SecureStore/AsyncStorage as needed.
- Supabase backs auth, recipes, likes, notifications, follows, usage logs, and bot history. `services/supabase.ts` validates migrations (e.g., recipe metadata columns) before anything else runs.
- Gemini handles text generation with retry/backoff across primary/fallback models; Flux handles imagery and uploads to Supabase storage.
- Quota tracking lives in `services/quotaState.ts`. Consecutive 429/overload failures auto-disable image generation and log telemetry; manual overrides exist for diagnostics.
- Billing uses Supabase functions and Stripe Edge Functions (`create-checkout`, `create-portal`, `stripe-webhook`). `logUsage` records recipe/image usage costs—note duplicate image logging between initial generation and regeneration.
- Validation: `utils/validation` sanitises AI output; invalid drafts are quarantined to avoid corrupt data.
- Analytics: `RecipeAnalytics` logs impressions/actions/search/generation events but currently writes to console (no Mixpanel/etc.). Sentry initialises only if `SENTRY_DSN` is present. **✅ RECENT**: Verbose debug logging removed from production code - only critical error logging and warnings preserved.

Full write-up: [State, Data & API](sections/state-and-data.md)

# Native Bridges & Platform Config
- Expo modules power auth, secure storage, image picker/manipulation, haptics, sharing, and deep linking. Community packages bring Google Sign-In, NetInfo, AsyncStorage, FlashList, Skia, Sentry.
- Android manifest declares internet/storage/microphone permissions and deep link intent filters; iOS Info.plist lists URL schemes and usage descriptions (camera, mic, photos). New architecture is enabled on both platforms.
- Expo Sharing enables user profile sharing; Flux downloads rely on `expo-file-system`. Review Android storage permissions to ensure they match scoped storage expectations.
- Outstanding: push notifications are flagged off (no expo-notifications setup). Integrate before enabling the feature flag.

Details: [Native Bridges](sections/native-bridges.md)

# Build, Scripts & CI/CD
- Scripts cover dev builds (`start`, `android`, `ios`, `web`), testing (`test`, `test:watch`, `test:quota`), lint guard (`check:imports`), and bot automation (`bot:post`, `bot:post-v2`, `bot:server`, `deploy:bot-function`).
- Tooling: Metro + NativeWind config, Babel aliasing, strict TypeScript, Jest with Expo preset and robust mocks (reanimated, FlashList, Lottie, Skia).
- Additional scripts: `cleanup-recipes.ts`, `update-unlimited-credits.ts` for maintenance (service role key required).
- No CI pipeline is committed yet—recommend adding GitHub Actions to run tests, linting, and type checks.

More: [Build & Config](sections/build-and-config.md)

# Configuration & Secrets

| Context | Variables | Notes |
| --- | --- | --- |
| Expo app (`app.config.ts` `extra`) | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `GEMINI_API_KEY`, `BFL_API_KEY`, `EXPO_PUBLIC_GEMINI_TEXT_MODEL`, `EXPO_PUBLIC_GEMINI_TEXT_FALLBACK_1`, `EXPO_PUBLIC_GEMINI_TEXT_FALLBACK_2`, Google OAuth client IDs (iOS/Android/Web), `EXPO_PUBLIC_APPLE_SERVICES_ID` | Required to run the app locally or in production. |
| Bot/scripts | `SUPABASE_SERVICE_ROLE_KEY`, `BOT_USER_ID`, `GEMINI_API_KEY`, `BFL_API_KEY`, optional `OPENAI_API_KEY` (legacy), `EXPO_PUBLIC_SUPABASE_URL` | Stored in `.env.local` for ts-node scripts and bot API server. |
| Supabase Edge Functions | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PLUS_PRICE_ID`, `STRIPE_PRO_PRICE_ID` | Deployed via `supabase functions deploy`. |
| Stripe checkout client | Uses Expo linking scheme `forked://checkout/*` for return URLs. Ensure schemes are configured before release. |

Recommendation: publish a `.env.example` covering all required variables for app, scripts, and Edge Functions.

# Testing & Quality Gates
- Automated tests (Jest) cover analytics helpers, formatting, tokens, imports, services (auth/recipes/quota), stores (auth/recipe), and validation. Coverage is heavily unit-focused with mocked Supabase.
- No component-level (RTL) or end-to-end (Detox) tests exist. Manual QA evidence fills the gap (`qa-evidence/`).
- Quality tooling: `check:imports` prevents reintroducing deprecated modules; strict TypeScript is enabled.
- Recommendations: add UI tests with React Native Testing Library, create Detox smoke suite, wire CI to run tests and linting, and track coverage.

More: [Testing & CI](sections/testing-and-ci.md)

# Risks & Recommendations (Prioritised)
- **Fix immediately (0–30 days)**:
  1. Store cookbook entries by stable recipe ID instead of title to avoid collisions.
  2. ✅ **COMPLETED**: Remove duplicate `logUsage` calls for image generation and strip verbose debug logs from production code.
  3. Provide `.env.example` and updated setup docs for app/scripts/functions.
  4. Add Jest coverage for cookbook persistence, quota edge cases, and recipe generation error paths.
  5. ✅ **Fixed**: Onboarding animation timing issue - components appeared immediately without proper typing/card reveal sequence. [Details](ONBOARDING_ANIMATION_FIX.md)
  6. ✅ **COMPLETED**: Verbose logging cleanup - removed 100+ debug logs from production while preserving critical errors. [Details](VERBOSE_LOGGING_CLEANUP.md)
- **Next (30–60 days)**:
  1. Refactor large screens into smaller components/hooks for maintainability.
  2. Align difficulty typing between UI and data (`RecipeCard` vs recipe schema).
  3. Introduce ESLint/Prettier and enforce via CI.
  4. Add Detox smoke tests for sign-in → create → publish → remix flow.
- **Later (60–90 days)**:
  1. Harden bot tooling (simulate runs, add tests) before exposing endpoints broadly.
  2. Integrate telemetry sink (Mixpanel, Segment, etc.) for `logTelemetry` events.
  3. Automate Supabase migration verification and document maintenance scripts.
  4. Plan push notification rollout if `ENABLE_PUSH_NOTIFICATIONS` will be enabled.

Detailed risk analysis: [Risks & Next Steps](sections/risks-and-next-steps.md)

# Full Inventory (Appendix)
- Screens & routes: [appendices/app.md](appendices/app.md)
- Components: [appendices/components.md](appendices/components.md)
- Services: [appendices/services.md](appendices/services.md)
- Stores: [appendices/stores.md](appendices/stores.md)
- Hooks: [appendices/hooks.md](appendices/hooks.md)
- Constants & prompts: [appendices/constants.md](appendices/constants.md)
- Utilities: [appendices/utils.md](appendices/utils.md)
- Contexts: [appendices/contexts.md](appendices/contexts.md)
- Types: [appendices/types.md](appendices/types.md)
- Scripts: [appendices/scripts.md](appendices/scripts.md)
- Supabase assets: [appendices/supabase.md](appendices/supabase.md)

Use these appendices for quick per-file descriptions and cross-links.
