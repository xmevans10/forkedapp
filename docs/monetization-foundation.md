# Monetization Foundation (Future)

## Current v1 policy
- **No monetization UI or checkout flows** are enabled in the client.
- **Free quota**: 5 recipe generations per local day.
- **Reset**: local midnight using client-provided timezone offset.
- **Quota exhausted UX**: modal message "sorry! more recipes at midnight".

## Data model (existing)
- `public.user_entitlements`
  - `tier`: `free | pro`
  - `recipes_quota`, `images_quota`, `unlimited_images`
  - `current_period_start`, `current_period_end`
  - `billing_status`, `subscription_status`
- `public.recipe_generations`
  - source-of-truth usage counts for quota windows
- `public.usage_logs` (server-only writes; disabled on client for v1)

## RPCs and edge functions
- Quota and usage RPCs:
  - `check_and_consume_usage(p_user_id, p_feature, p_cost, p_return_extended, p_tz_offset_minutes)`
  - `get_user_generation_context(p_user_id, p_feature, p_cost, p_tz_offset_minutes)`
  - `can_user_generate_recipe(p_user_id, p_tz_offset_minutes)`
  - `get_user_current_usage(p_user_id, p_tz_offset_minutes)`
  - `get_usage_status_detailed(p_user_id, p_tz_offset_minutes)`
- Edge functions:
  - `ai-generate-text` / `ai-generate-image` / `enqueue-generation-job`
  - Pass `timezone_offset_minutes` through to quota RPCs.

## Future monetization checklist
1. **Payments**
   - Choose provider (App Store / Stripe / both).
   - Reinstate subscription management UI and settings entry points.
   - Enable receipt validation or webhook-based entitlement updates.
2. **Entitlements**
   - Update `user_entitlements` on purchase/renewal/cancel.
   - Keep `current_period_start/end` aligned with billing period.
3. **Quotas**
   - Free tier: remain daily or revise.
   - Pro tier: unlimited or higher quota.
   - Validate changes via RPC integration tests.
4. **Client UX**
   - Add upgrade CTAs where appropriate.
   - Add clear quota messaging and recovery flows.
5. **Security/RLS**
   - Ensure only service role can modify entitlements, rate limits, and usage logs.
6. **Analytics**
   - Re-enable server-side usage logging to `usage_logs`.
   - Add conversion and paywall funnel events.

## Notes
- Client billing/usage logging is intentionally disabled in v1.
- All quota checks should remain server-authoritative.
