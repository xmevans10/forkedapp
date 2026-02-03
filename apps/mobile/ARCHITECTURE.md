# Architecture

## Routing

- File-based routing via Expo Router in `apps/mobile/app/`.
- Route guard in `apps/mobile/app/_layout.tsx` redirects:
  - unauthenticated → `/(auth)/sign-in`
  - authenticated → `/(tabs)/feed`

## Modules

- `apps/mobile/src/config/env.ts`: reads + validates `EXPO_PUBLIC_*` config
- `apps/mobile/src/services/supabase.ts`: Supabase client (auth persisted in SecureStore)
- `apps/mobile/src/features/auth/AuthProvider.tsx`: auth state + actions
- `apps/mobile/src/services/generation.ts`: recipe generation via job queue
- `apps/mobile/src/services/recipes.ts`: recipe CRUD + like/save
- `apps/mobile/src/services/billing.ts`: receipt validation via `validate-apple-receipt`

## Recipe generation flow (MVP)

1) User enters prompt on `/(tabs)/create`
2) App builds a strict JSON prompt template and calls:
   - `enqueue-generation-job` (text)
3) App polls:
   - `get-generation-job-status`
4) App parses the model JSON and inserts a **draft** row into `recipes` (`is_public=false`)
5) User can publish from the recipe detail screen (sets `is_public=true`)

## Zero-trust client rules

- No Supabase service role key or provider keys in the client.
- Any “costly” or entitlement-mutation behavior is handled by Edge Functions/RPCs.
- Logging is redacted in `apps/mobile/src/lib/logger.ts` to avoid token leaks.

