# Security & Backend Hardening Plan (January 17 2025)

## Objective
Reduce exposure of sensitive credentials, tighten Supabase storage access, ensure automation respects RLS, and eliminate inadvertent PII logging.

## Scope
Touches Expo app configuration, Supabase migration policies, backend service code, and automated bot scripts. No database data migrations required; focus is configuration and access control.

## Workstream A – Secret Management
1. Replace static `app.json` secrets with a typed `app.config.ts` that reads from environment variables.
2. Remove committed API keys from source; document expected env vars via `.env.example`.
3. Update Gemini service to fail fast when the key is missing instead of silently running with an empty string.

## Workstream B – Supabase Storage Policies
1. Create a migration that tightens `recipe-images` and `avatars` bucket policies so new uploads must live under `<user_id>/…`.
2. Update client upload logic to write files to `userId/<random>.<ext>` so it passes the new policy.
3. Add doc comment (or README note) explaining the per-user folder convention.

## Workstream C – Bot Automation Credentials
1. Update Supabase Edge Function (`bot-recipe-poster`) to require `SUPABASE_SERVICE_ROLE_KEY` and avoid anon key usage.
2. Update local bot script to use the same service-role key environment variable.
3. Clarify expected secrets in docs to prevent developers from falling back to anon credentials.

## Workstream D – Logging Hygiene
1. Remove verbose PII logging from `services/auth.ts` (profile updates).
2. Replace with a concise debug statement guarded by `__DEV__` if necessary.

## Validation
- Static check: ensure no secrets remain in tracked files (`rg` for key patterns).
- Lint/TypeScript build to confirm new config compiles.
- Manual reasoning that storage path + policies align (unit tests not required yet).

## Out of Scope
- Rotating deployed Supabase keys (requires dashboard access).
- Adding runtime monitoring/telemetry.

