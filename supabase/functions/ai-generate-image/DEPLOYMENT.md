# AI Generate Image Edge Function - Deployment Guide

## Pre-Deployment Checklist

Before deploying, ensure:

- [ ] Deno is installed locally (for type checking)
- [ ] Supabase CLI is installed and authenticated
- [ ] Project is linked: `supabase link --project-ref [your-project-ref]`
- [ ] All migrations are applied
- [ ] Shared dependencies exist (`_shared/subscriptions.ts`, `_shared/logger.ts`)

## Type Checking

Run type checking locally before deployment:

```bash
./scripts/check-edge-function.sh supabase/functions/ai-generate-image/index.ts
```

If Deno is not installed, the script will provide installation instructions. To require Deno (e.g., in CI), use the `--strict` flag:

```bash
./scripts/check-edge-function.sh --strict supabase/functions/ai-generate-image/index.ts
```

To install Deno manually:

```bash
curl -fsSL https://deno.land/install.sh | sh
```

## Deployment

### Option 1: Deploy Single Function

```bash
supabase functions deploy ai-generate-image
```

### Option 2: Deploy via Script

The function is included in the main deployment script:

```bash
./scripts/deploy-resilient-ai.sh
```

### Option 3: Deploy via Supabase Dashboard

1. Navigate to your Supabase project dashboard
2. Go to Edge Functions
3. Upload the `supabase/functions/ai-generate-image` directory
4. Ensure environment variables are set:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`

## Post-Deployment Verification

### 1. Test Function Endpoint

```bash
curl -X POST https://[your-project-ref].supabase.co/functions/v1/ai-generate-image \
  -H "Authorization: Bearer [your-anon-key]" \
  -H "Content-Type: application/json" \
  -d '{
    "feature": "recipe_package",
    "cost": 1,
    "provider": "flux",
    "payload": {
      "prompt": "A delicious chocolate cake"
    }
  }'
```

Expected response (202 Accepted):
```json
{
  "job_id": "uuid-here",
  "status": "pending",
  "message": "Image generation job enqueued successfully"
}
```

### 2. Verify Job in Database

```sql
SELECT 
  id,
  user_id,
  job_type,
  status,
  prompt,
  options->>'provider' as provider,
  metadata->>'feature' as feature,
  created_at
FROM generation_jobs
WHERE job_type = 'image'
ORDER BY created_at DESC
LIMIT 10;
```

### 3. Check Function Logs

```bash
supabase functions logs ai-generate-image --tail
```

Look for:
- `image_generation_job_enqueued` events (successful enqueues)
- `generation_blocked_quota` events (quota rejections)
- Any error messages

### 4. Verify Worker Processing

Monitor the `process-generation-jobs` function to ensure it picks up and processes the enqueued jobs:

```bash
supabase functions logs process-generation-jobs --tail
```

## Rollback

If you need to rollback to a previous version:

1. Identify the previous version commit
2. Checkout that version:
   ```bash
   git checkout [previous-commit] -- supabase/functions/ai-generate-image
   ```
3. Redeploy:
   ```bash
   supabase functions deploy ai-generate-image
   ```

## Environment Variables

Ensure these are set in your Supabase project:

- `SUPABASE_URL` - Your Supabase project URL
- `SUPABASE_ANON_KEY` - Your project's anon/public key
- `SUPABASE_SERVICE_ROLE_KEY` - Your project's service role key (for rate limiting and job insertion)

These are typically set automatically by Supabase, but verify in the dashboard under Project Settings > Edge Functions.

## Troubleshooting

### Function Not Found (404)

- Verify the function name matches exactly: `ai-generate-image`
- Check that deployment completed successfully
- Ensure you're using the correct project reference

### Authentication Errors (401)

- Verify the Authorization header includes a valid JWT token
- Check that the user is authenticated in your app
- Ensure RLS policies allow the user to insert jobs

### Rate Limit Errors (429)

- Check the `rate_limits` table for the user's current count
- Verify rate limit cleanup is running (should auto-cleanup old windows)
- Adjust rate limits if needed (currently 5 requests/minute)

### Quota Errors (402)

- Check user's subscription status in `user_entitlements`
- Verify quota pre-check RPC function `get_user_generation_context` is working
- Check for billing issues or delinquent accounts

### Job Insertion Failures (500)

- Check database connection
- Verify `generation_jobs` table exists and has correct schema
- Check RLS policies allow service role to insert jobs
- Review function logs for detailed error messages



