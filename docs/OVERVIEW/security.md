# Security Tokens

The following controls keep internal diagnostics and job processing endpoints locked down. Set these values with `supabase secrets set` (or the dashboard) in every environment and rotate them if exposed.

## Diagnostics Environment Status

- `DIAGNOSTICS_TOKEN` is read by `supabase/functions/diagnostics-env-status`.
- Every request must include `X-Diagnostics-Token: <DIAGNOSTICS_TOKEN>` along with a valid Supabase auth header. Missing or mismatched tokens return HTTP 401 before any data is returned.

### Server-Side Configuration

Set the token as a Supabase Edge Function secret:

```bash
supabase secrets set DIAGNOSTICS_TOKEN="dev-only-diagnostics-token"
```

### Client-Side Configuration

The client app must also have access to the same token to include it in requests. Configure it via environment variable:

1. Add to your `.env` or `.env.local` file:
   ```bash
   EXPO_PUBLIC_DIAGNOSTICS_TOKEN="dev-only-diagnostics-token"
   ```

2. The token is automatically loaded from `process.env.EXPO_PUBLIC_DIAGNOSTICS_TOKEN` in `constants/config.ts` and passed to the edge function via the `X-Diagnostics-Token` header in `hooks/useDiagnostics.ts`.

3. **Security Note**: The token is only available in `__DEV__` builds by default. For production diagnostics access, ensure the token is set but consider additional access controls.

4. If the token is missing or mismatched, the diagnostics screen will show an error message indicating the configuration issue.

## Generation Job Worker

- `supabase/functions/process-generation-jobs` now requires either an `Authorization` header that carries the Supabase service-role JWT or a `secret=<GENERATION_WORKER_SECRET>` query parameter.
- `GENERATION_WORKER_SECRET` is only known to trusted automation (cron, GitHub Actions, etc.). Requests missing both auth methods are rejected with HTTP 401 and jobs are never processed.
- Recommended command:

```bash
supabase secrets set GENERATION_WORKER_SECRET="dev-only-worker-secret"
```

- Use the `secret` query parameter only for manual diagnostics (e.g., `https://<project>.functions.supabase.co/process-generation-jobs?secret=$GENERATION_WORKER_SECRET`). Preferred automation should rely on the service-role Authorization header instead.
