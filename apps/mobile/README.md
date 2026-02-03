# Forked (Rebuild) — Expo / React Native iOS app

This is the rebuilt mobile app, intended to replace the legacy app at the repo root.

## Goals

- Ship-ready iOS app (TestFlight → App Store)
- Zero-trust client: no secrets in the app bundle
- Supabase backend (auth/db/storage/functions) stays the source of truth

## Setup

1) Install dependencies

```bash
cd apps/mobile
npm install
```

2) Configure environment

```bash
cp .env.example .env
```

Set at minimum:
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`

Optional:
- `EXPO_PUBLIC_SENTRY_DSN`
- `EXPO_PUBLIC_POSTHOG_KEY`
- `EXPO_PUBLIC_POSTHOG_HOST`

## Run (iOS)

```bash
cd apps/mobile
npm run start
```

Then run on a device/simulator from Expo.

## Backend requirements (Supabase)

This app depends on:
- DB migrations in `supabase/migrations/` being applied
- Edge Functions deployed (notably):
  - `enqueue-generation-job`
  - `get-generation-job-status`
  - `process-generation-jobs` (worker; must be triggered via cron/automation)
  - `validate-apple-receipt` (IAP receipt validation)

## Security model (must-know)

- Client uses **only** `EXPO_PUBLIC_*` variables (public Supabase URL + anon key, Sentry DSN, PostHog key).
- Provider keys (Gemini/Flux/Apple shared secret/Supabase service role) must be stored server-side in Supabase secrets.
- Any endpoint that can spend money or mutate entitlements/quota must be server-side and require auth.

