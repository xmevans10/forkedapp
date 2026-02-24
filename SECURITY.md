# Security Overview (iOS Release)

This project is built around a **zero-trust client** model: the mobile app is considered attacker-controlled. Anything that must be protected (money, quota, entitlements, provider API keys, admin actions) must be enforced **server-side**.

## Non‑negotiables

- **Never ship secrets to the client.** Only use `EXPO_PUBLIC_*` for non-secret config.
- **No public Edge Functions that spend money.** Internal automation endpoints must require a Supabase **service-role** JWT (or a dedicated secret).
- **RLS everywhere.** Supabase tables that can be accessed from the client must have Row Level Security enabled with explicit policies.
- **Secure token storage.** Auth tokens live in Keychain/Keystore via `expo-secure-store` (`services/secureStorage.ts`).
- **Dev/Admin tooling must not exist in production builds.** Guard dev-only screens/actions behind `__DEV__` (see `hooks/useDevAccess.ts`).

## Secrets & configuration

- Local dev: use `.env.local` (never commit).
- CI / EAS: use environment variables / secrets management.
- Supabase Edge Functions: set secrets with `supabase secrets set …` (or dashboard) and rotate if exposed.

## Internal-only endpoints

These endpoints are for automation/ops and require a **service-role** JWT:

- `supabase/functions/bot-recipe-poster` (automated recipe posting)
- `supabase/functions/diagnostics-env-status` (checks which secrets are present)

## Guard rails in this repo

- `scripts/check-forbidden-imports.ts` blocks known-bad patterns (including local debug ingest endpoints).
- `.gitignore` excludes env files and build artifacts.

## Release checklist (minimum)

- Rotate keys if any secrets were ever shared or logged.
- Verify all Edge Functions that call paid providers require auth and rate limiting.
- Confirm RLS policies for every table reachable from the client.
- Ensure dev-only routes/features are unreachable in release builds (`__DEV__` is false).
- Run `npm test`, `npm run lint`, and `npm run check:imports` before shipping.
