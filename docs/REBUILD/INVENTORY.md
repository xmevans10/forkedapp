# Rebuild Inventory (Legacy App)

This document inventories the current Expo app at the repo root. It was originally written to support a parallel rebuild under `apps/mobile/`, but that rebuild has been removed; this inventory is still useful for any future refactor/rewrite planning.

## App Routes / Screens (from `app/`)

**Tabs**
- Feed: `app/(tabs)/index.tsx` (For You / Following feed, remix/fork, search modal)
- Cookbook: `app/(tabs)/cookbook.tsx` (Drafts + Saved + Cooking tabs, bulk actions, remix)
- Create: `app/(tabs)/create.tsx` (recipe generation compose)
- Notifications: `app/(tabs)/notifications.tsx`
- Profile: `app/(tabs)/profile.tsx`

**Auth / Onboarding**
- Auth entry: `app/auth.tsx`
- OAuth callback: `app/auth/callback.tsx`
- Reset password: `app/reset-password.tsx`
- Onboarding: `app/onboarding/index.tsx`

**Recipes**
- Recipe detail: `app/recipe/[id].tsx`
- Recipe preview: `app/recipe-preview.tsx`
- Generating/progress: `app/generating.tsx`
- Search results: `app/searchresults.tsx`

**Social**
- User profile: `app/user/[username].tsx`
- Followers/following list: `app/followers-following/[userId].tsx`

**Cooking**
- Cooking history: `app/cooking-history/index.tsx`
- Cooking stats: `app/cooking-stats.tsx`

**Settings**
- Settings shell: `app/settings/_layout.tsx`, `app/settings/index.tsx`
- Account: `app/settings/account.tsx`
- Subscription: `app/settings/subscription.tsx`
- Notifications: `app/settings/notifications.tsx`
- Preferences: `app/settings/preferences.tsx`
- Privacy: `app/settings/privacy.tsx`
- Security: `app/settings/security.tsx`
- About/Support/Terms: `app/settings/about.tsx`, `app/settings/support.tsx`, `app/settings/terms.tsx`

**Internal / Dev**
- Diagnostics: `app/diagnostics.tsx`
- Admin cleanup: `app/admin/cleanse-duplicates.tsx`
- Log viewer: `app/log.ts`

## Backend Touchpoints (Supabase)

### Edge Functions (from `supabase/functions/`)
- `ai-generate-text` (Gemini text generation, quota/rate limiting)
- `ai-generate-image` (Flux image generation, quota/rate limiting)
- `enqueue-generation-job` (enqueue async generation jobs)
- `get-generation-job-status` (poll job status/result)
- `process-generation-jobs` (worker to process queued jobs; intended for trusted automation)
- `moderate-image` (image moderation)
- `send-push-notification` (push delivery)
- `recipe-share` (public share page/redirect for a recipe id)
- `create-checkout-session` (Stripe checkout session)
- `validate-apple-receipt` (server-side Apple receipt validation; updates entitlements/subscriptions)
- `bot-recipe-poster` (bot recipe generation/posting; intended for trusted automation)
- `diagnostics-env-status` (environment diagnostics; intended for trusted automation)

### RPC / Postgres Functions (called from client)
Observed via `supabase.rpc()` usage:
- Feed/search: `get_recipe_feed`, `search_recipes`
- Likes: `get_liked_recipes` (+ like/unlike via direct table writes)
- Comments: `get_recipe_comments_tree`, `get_comment_replies`
- Notifications: `create_notification_secure`, `get_notifications`, `get_notification_preferences`, `should_send_notification`
- Reviews: `get_recipe_reviews`, `get_recipe_reviews_summary`
- Usage/quota: `get_usage_status_detailed` (plus server-only `get_user_generation_context`, `check_rate_limit_secure`, `check_and_consume_usage`)

### Database Tables (from migrations)
Core:
- `users`, `recipes`
Social:
- `likes`, `saves`, `follows`, `remixes`
Comments/engagement:
- `comments`, `comment_likes`, `comment_mentions`, `reviews`, `engagement_events`, `recipe_completion_events`
Notifications:
- `notifications`, `device_tokens`, `notification_preferences`
Billing/entitlements/quota:
- `user_entitlements`, `usage_logs`, `subscription_history`, `subscriptions`
- `features`, `usage_counters`, `rate_limits`, `receipts`, `recipe_generations`
Async generation:
- `generation_jobs`
Ops/audit:
- `bot_generation_log`, `trigger_audit_log`, `app_settings`, `analytics_events`

### Storage Buckets / Policies (from migrations)
- Buckets exist for recipe media (e.g. recipe images) and covers; policies are tightened over time in later migrations.

## Major Client Dependencies (legacy `package.json`)

**Backend**
- `@supabase/supabase-js`

**Navigation**
- `expo-router`

**Auth**
- `expo-apple-authentication`, `expo-auth-session`, `expo-secure-store`

**Monetization**
- `react-native-iap`

**Observability**
- `@sentry/react-native`, `posthog-react-native`

**State/UI**
- `zustand`, `nativewind`, `@shopify/flash-list`
- (heavier/optional): `@shopify/react-native-skia`, `react-native-worklets`, `lottie-react-native`
