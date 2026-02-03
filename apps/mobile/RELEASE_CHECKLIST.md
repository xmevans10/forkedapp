# iOS Release Checklist (TestFlight → App Store)

## Before building

- Supabase migrations applied for the target project (`supabase/migrations/`)
- Supabase Edge Functions deployed
- Background job processing configured:
  - `process-generation-jobs` invoked via cron/automation (or DB trigger/cron fallback if enabled)
- Secrets set server-side (Supabase secrets / dashboard):
  - `GEMINI_API_KEY`, `BFL_API_KEY` (if using AI/image generation)
  - `APPLE_SHARED_SECRET` (for `validate-apple-receipt`)
  - `SUPABASE_SERVICE_ROLE_KEY` (required for internal automation endpoints)

## App configuration

- `apps/mobile/.env` contains only `EXPO_PUBLIC_*` values (no secrets)
- `apps/mobile/app.config.ts` bundle identifier matches App Store Connect (`com.forkedapp.app`)
- Apple Sign In enabled in Apple Developer + App Store Connect
- Superwall configured (`EXPO_PUBLIC_SUPERWALL_API_KEY` set; placement `upgrade_pro` exists)
- Sentry DSN configured (optional but recommended)

## QA (minimum)

- Sign up / sign in (email/password)
- Apple sign-in (device test)
- Generate recipe → saved as draft → view detail
- Publish recipe → appears in feed
- Like/save/share works
- Paywall presents on device + purchase/restore works (sandbox)
- App cold-starts without crashing

## EAS (do not run automatically)

From `apps/mobile/`:

```bash
eas build --platform ios --profile production
```
