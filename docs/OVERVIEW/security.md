# Security Tokens

The following controls keep internal diagnostics and job processing endpoints locked down. Set these values with `supabase secrets set` (or the dashboard) in every environment and rotate them if exposed.

## Diagnostics Environment Status

- `supabase/functions/diagnostics-env-status` is **internal-only** and now requires the Supabase **service-role JWT**.
- Requests must include `Authorization: Bearer <SUPABASE_SERVICE_ROLE_KEY>`. Missing or mismatched auth returns HTTP 401 before any data is returned.

### Server-Side Configuration

Ensure the Supabase service role key is present as a Supabase Edge Function secret (standard Supabase env):

```bash
supabase secrets set SUPABASE_SERVICE_ROLE_KEY="..."
```

### Client-Side Configuration

Diagnostics env status must **not** be called from the client app. No client-shipped secret/token is allowed.

## Generation Job Worker

- `supabase/functions/process-generation-jobs` now requires either an `Authorization` header that carries the Supabase service-role JWT or a `secret=<GENERATION_WORKER_SECRET>` query parameter.
- `GENERATION_WORKER_SECRET` is only known to trusted automation (cron, GitHub Actions, etc.). Requests missing both auth methods are rejected with HTTP 401 and jobs are never processed.
- Recommended command:

```bash
supabase secrets set GENERATION_WORKER_SECRET="dev-only-worker-secret"
```

- Use the `secret` query parameter only for manual diagnostics (e.g., `https://<project>.functions.supabase.co/process-generation-jobs?secret=$GENERATION_WORKER_SECRET`). Preferred automation should rely on the service-role Authorization header instead.

## Bot Recipe Poster

- `supabase/functions/bot-recipe-poster` is **internal-only** and requires `Authorization: Bearer <SUPABASE_SERVICE_ROLE_KEY>`.
- Do not call this function from the client app.
