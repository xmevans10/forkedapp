# Supabase Assets

| Item | What it does | Notes |
| --- | --- | --- |
| [supabase/functions/bot-recipe-poster](../../supabase/functions/bot-recipe-poster) | Edge Function that generates and posts recipes as the bot user. | Uses Gemini + Flux, logs to history tables, CORS-enabled for GitHub Actions. |
| [supabase/functions/create-checkout](../../supabase/functions/create-checkout) | Creates Stripe Checkout sessions for Plus/Pro tiers. | Requires `SUPABASE_SERVICE_ROLE_KEY`, Stripe price IDs, and success/cancel URLs. |
| [supabase/functions/create-portal](../../supabase/functions/create-portal) | Opens Stripe billing portal for existing subscribers. | Accepts optional return URL and reuses Stripe customer. |
| [supabase/functions/stripe-webhook](../../supabase/functions/stripe-webhook) | Processes Stripe subscription webhooks to maintain entitlements and history. | Handles create/update/delete, payment succeeded/failed, updates quotas. |
| [supabase/migrations/](../../supabase/migrations) | Database schema changes (26 files). | Includes notifications table (006), comments (008), feed/search fixes (007,009,026), recipe metadata (010,016), quota tables (020,021), client temp IDs for drafts (20250117000001), indexes/policies for performance (20250117000002, 20250117090000), and bot logging tables (20250127/20250130). |
| [supabase/README.md](../../supabase/README.md) | Setup instructions for Supabase project. | Covers CLI commands and environment variables. |
