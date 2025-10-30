# Services Directory

| File | What it does | Notes |
| --- | --- | --- |
| [services/index.ts](../../services/index.ts) | Barrel export for all service modules. | Keeps `@services` alias tidy. |
| [services/supabase.ts](../../services/supabase.ts) | Configures Supabase client and schema health checks. | Validates required columns (meal_type, caption, etc.) and exposes diagnostics helpers. |
| [services/auth.ts](../../services/auth.ts) | Handles email/password, Google, Apple auth, profile updates, password reset/deletion. | Wraps Supabase auth APIs, Expo WebBrowser, Apple/Google SDKs. |
| [services/user.ts](../../services/user.ts) | Fetches profiles, stats, liked recipes, uploads avatars. | Ensures storage paths include user ID for RLS compliance. |
| [services/recipes.ts](../../services/recipes.ts) | Recipe CRUD plus feed/follow queries. | Uses RPCs (`get_recipe_feed`, `search_recipes`), handles metadata migrations, creates notifications on like/remix. |
| [services/comments.ts](../../services/comments.ts) | Comment CRUD via Supabase functions. | Creates notifications when commenting on someone else’s recipe. |
| [services/social.ts](../../services/social.ts) | Follow/unfollow APIs and follower lists. | Emits follow notifications and performs optimistic updates. |
| [services/notifications.ts](../../services/notifications.ts) | Notification listing, counts, mark read/delete. | Gracefully handles missing RPCs with empty states. |
| [services/search.ts](../../services/search.ts) | Search RPC wrapper and local filtering utilities. | Provides debounced helper and local fallback. |
| [services/billing.ts](../../services/billing.ts) | Logs usage costs and calculates recipe/image pricing. | `logUsage` writes to `usage_logs`; `logTelemetry` import currently unused. |
| [services/quotaState.ts](../../services/quotaState.ts) | Tracks Gemini quota failures and manages auto-disable/recovery. | Stores state in AsyncStorage, logs telemetry, exposes reset/force-enable helpers. |
| [services/recipeGeneration.ts](../../services/recipeGeneration.ts) | Orchestrates Gemini text + Flux image generation with quota/billing checks. | Handles fallback models, sync queue enrolment, telemetry/cost logging. |
| [services/gemini.ts](../../services/gemini.ts) | Initializes Google Generative AI client. | Throws descriptive error if `GEMINI_API_KEY` absent. |
| [services/flux.ts](../../services/flux.ts) | Calls Black Forest Labs Flux API and stores results in Supabase storage. | Supports webhook polling, uploads with user/recipe prefixes. |
| [services/sentry.ts](../../services/sentry.ts) | Boots Sentry error tracking and exposes helper functions. | Optional—logs warning if DSN missing. |
| [services/cleanup.ts](../../services/cleanup.ts) | Utility to purge invalid Supabase data. | Used by maintenance scripts to remove or backfill records. |
| [services/__tests__](../../services/__tests__) | Jest tests for config models, quota state, recipe generation, recipes. | Provide partial coverage; many rely on environment flags. |
