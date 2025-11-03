# State, Data & APIs

## State Management

State is handled with **Zustand** stores:

| Store | Responsibilities | Persistence |
| --- | --- | --- |
| [`authStore`](../../stores/authStore.ts) | Tracks Supabase user/session, loading flags, schema health status. Provides sign-in/out (email, Google, Apple), profile updates, Sentry user sync. | SecureStore (session JSON trimmed to stay under 2 KB). |
| [`recipeStore`](../../stores/recipeStore.ts) | Manages AI/manual recipe generation, saved recipes, likes, offline sync queue, migration helpers, error states. Includes telemetry logging for migration recipe prompt debugging. | AsyncStorage via `persist`. Cookbook deduplicates by recipe db_id/temp_id with automatic cleanup of legacy duplicates on rehydration. |
| [`notificationStore`](../../stores/notificationStore.ts) | Fetches paginated notifications, unread counts, mark-as-read/delete. | In-memory (no persistence). |
| [`socialStore`](../../stores/socialStore.ts) | Maintains following IDs, optimistic follow/unfollow, per-user loading states. | AsyncStorage (`social-storage`). |

Supporting hooks:
- `useDrafts` merges Supabase drafts with local pending recipes and triggers `processSyncQueue`.
- `useRecipeCounts` queries published/draft counts and reconciles with local pending items, logging drift when mismatched.
- `useQuotaState` surfaces Gemini quota status (`allowed`, `nextRetryTime`) with optional auto-refresh.

## Data Flow Overview

1. **UI** components/screen hooks interact with stores (e.g., `generateRecipeWithImage`, `follow`, `markAllAsRead`).
2. **Stores** call `services/` modules for network work:
   - Recipe generation uses Gemini (text) + Flux (image) clients (`services/recipeGeneration.ts`, `services/flux.ts`).
   - Supabase RPCs/table operations for feeds, drafts, comments, notifications, social graph, schema checks (`services/recipes.ts`, `services/notifications.ts`, `services/social.ts`, `services/supabase.ts`).
   - Quota logic consults Supabase RPCs (`can_user_generate_recipe`, `can_user_generate_image`) and local quota state to determine when to pause image generation (`services/quotaState.ts`).
   - Billing logs usage into `usage_logs` table and interacts with Stripe Edge Functions (`services/billing.ts`).
3. **Services** return data/promises; stores update state and optionally persist to AsyncStorage/SecureStore.
4. **Offline sync**: When manual recipes or drafts can’t hit Supabase, `recipeStore` enqueues them with retry/backoff. NetInfo listener in `_layout.tsx` retries when connectivity returns.

## Networking & External APIs

| Layer | Provider | Details |
| --- | --- | --- |
| Supabase | `@supabase/supabase-js` | Auth, Postgres tables, RPCs (`get_recipe_feed`, `search_recipes`, quota checks, bot logging). Schema health validation guards against missing migrations. |
| Gemini (text) | `@google/generative-ai` | Primary + two fallback models. Responses cleaned and validated with Zod before use. Retry/backoff implemented with exponential delay. |
| Flux (image) | BFL REST API via `axios` | Generates 1024×1024 JPEGs, polls status, uploads to Supabase storage (`recipe-images` bucket). |
| Stripe | Supabase Edge Functions (`create-checkout`, `create-portal`, `stripe-webhook`) | Checkout and billing portal flows, entitlement updates via webhooks. |

## Data Validation & Telemetry

- **Validation**: `utils/validation` sanitises AI output (auto-fills prompts, normalises ingredients) before inserting into Supabase; invalid recipes are quarantined and logged.
- **Analytics**: `utils/analytics` provides impression/action tracking; outputs to console via `logTelemetry`. Sentry initialisation optional (`SENTRY_DSN` env). `services/billing.logUsage` writes to `usage_logs` table (and still prints to console). See [POSTHOG_INTEGRATION_PLAN.md](../POSTHOG_INTEGRATION_PLAN.md) for wiring `logTelemetry` to PostHog and Superwall funnels.
- **Quota tracking**: `services/quotaState` records 429/overload failures, auto-disables image generation after threshold, and logs events (`gemini_auto_disabled`, etc.). Exports `sanitizeState` and `cachedState` for external access and cache management.

## Supabase Schema Expectations

Key migrations used by the app include:
- Notifications (`006_create_notifications_table.sql`) and functions for unread counts.
- Comments table (`008_create_comments_table.sql`) with RPCs for listing counts.
- Recipe feed/search fixes (`007`, `009`, `026`) and metadata columns (`010`, `016`, `017`).
- Billing tables and quota functions (`020_create_billing_tables.sql`, `021_create_billing_functions.sql`).
- Draft client temp IDs (`20250117000001_add_client_temp_id.sql`) and storage policy tightening (`20250117090000_tighten_storage_policies.sql`).
- Bot logging tables (`20250127_bot_generation_log.sql`, `20250130_fix_bot_log_fkey.sql`).

Missing migrations surface as readable errors via `validateSchemaHealth()` to prevent silent failure.

## Notable Observations

- Cookbook storage keys recipes by **title** rather than ID, causing collisions if users reuse names.
- `services/recipeGeneration` still logs recipe generation cost via telemetry and Supabase, but no longer double-logs; however image generation logging occurs both before and after storage upload—ensure semantics match expectations.
- `logTelemetry` is used for analytics but no external sink is wired yet; see [POSTHOG_INTEGRATION_PLAN.md](../POSTHOG_INTEGRATION_PLAN.md) for the rollout sequence.

Refer to the data flow Mermaid diagram in the main cheatsheet for a visual summary.
