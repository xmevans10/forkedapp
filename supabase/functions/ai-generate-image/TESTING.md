# AI Generate Image Edge Function - Testing Guide

## Local Smoke Test

Spin up the edge function locally with Supabase CLI:

```bash
./scripts/serve-ai-generate-image.sh supabase/.env.local
```

This wraps `supabase functions serve ai-generate-image` and ensures the expected env file is loaded. Keep the worker running and issue curl requests against `http://localhost:54321/functions/v1/ai-generate-image` while iterating.

## Pre-Deployment Testing

### 1. Type Checking

```bash
./scripts/check-edge-function.sh supabase/functions/ai-generate-image/index.ts
```

This verifies:
- TypeScript types are correct
- Imports resolve correctly
- No syntax errors

**Note:** If Deno is not installed, the script will skip type checking with a helpful message. To require Deno (e.g., in CI), use the `--strict` flag:

```bash
./scripts/check-edge-function.sh --strict supabase/functions/ai-generate-image/index.ts
```

### 2. Unit Tests

Run the test suite:

```bash
# If using Jest
npm test -- supabase/functions/ai-generate-image/__tests__/shim.test.ts

# Or with Deno test (if configured)
deno test supabase/functions/ai-generate-image/__tests__/
```

Test coverage includes:
- ✅ Base64 stripping behavior
- ✅ Provider validation
- ✅ Rate limit enforcement
- ✅ Quota pre-check failures
- ✅ Subscription validation failures
- ✅ Empty prompt after trimming
- ✅ Invalid provider values
- ✅ Rate limit edge cases
- ✅ Error response standardization

## Post-Deployment Testing

### 1. Basic Functionality Test

**Test successful job enqueue:**

```bash
curl -X POST https://[project-ref].supabase.co/functions/v1/ai-generate-image \
  -H "Authorization: Bearer [user-jwt-token]" \
  -H "Content-Type: application/json" \
  -d '{
    "feature": "recipe_package",
    "cost": 1,
    "provider": "flux",
    "payload": {
      "prompt": "A beautiful sunset over mountains"
    }
  }'
```

**Expected:** 202 Accepted with `job_id`

**Verify in database:**
```sql
SELECT * FROM generation_jobs 
WHERE id = '[job_id_from_response]';
```

### 2. Provider Validation Test

**Test invalid provider:**

```bash
curl -X POST https://[project-ref].supabase.co/functions/v1/ai-generate-image \
  -H "Authorization: Bearer [user-jwt-token]" \
  -H "Content-Type: application/json" \
  -d '{
    "provider": "invalid_provider",
    "payload": {
      "prompt": "Test"
    }
  }'
```

**Expected:** 400 Bad Request with `error: "invalid_provider"`

### 3. Base64 Stripping Test

**Test payload with base64 image:**

```bash
curl -X POST https://[project-ref].supabase.co/functions/v1/ai-generate-image \
  -H "Authorization: Bearer [user-jwt-token]" \
  -H "Content-Type: application/json" \
  -d '{
    "payload": {
      "prompt": "Test",
      "image": "data:image/jpeg;base64,/9j/4AAQSkZJRg=="
    }
  }'
```

**Verify:** Check that job.options does NOT contain `image` field:
```sql
SELECT options FROM generation_jobs 
WHERE id = '[job_id]';
-- Should NOT have "image" key in options JSON
```

### 4. Rate Limiting Test

**Test rate limit enforcement:**

```bash
# Make 6 requests rapidly (limit is 5/minute)
for i in {1..6}; do
  curl -X POST https://[project-ref].supabase.co/functions/v1/ai-generate-image \
    -H "Authorization: Bearer [user-jwt-token]" \
    -H "Content-Type: application/json" \
    -d '{
      "payload": {"prompt": "Test '${i}'"}
    }'
  echo ""
  sleep 1
done
```

**Expected:** First 5 succeed (202), 6th fails (429 Rate Limit Exceeded)

### 5. Subscription Validation Test

**Test premium feature without subscription:**

```bash
# Use a free-tier user token
curl -X POST https://[project-ref].supabase.co/functions/v1/ai-generate-image \
  -H "Authorization: Bearer [free-user-jwt-token]" \
  -H "Content-Type: application/json" \
  -d '{
    "feature": "recipe_package",
    "payload": {
      "prompt": "Test"
    }
  }'
```

**Expected:** 402 Payment Required with `error: "pro_subscription_required"`

### 6. Quota Exhaustion Test

**Test with user who has exhausted quota:**

```bash
# Use a user who has used all their quota
curl -X POST https://[project-ref].supabase.co/functions/v1/ai-generate-image \
  -H "Authorization: Bearer [quota-exhausted-user-token]" \
  -H "Content-Type: application/json" \
  -d '{
    "payload": {
      "prompt": "Test"
    }
  }'
```

**Expected:** 402 Payment Required with `error: "quota_exhausted"`

### 7. Prompt Trimming Test

**Test with whitespace-only prompt:**

```bash
curl -X POST https://[project-ref].supabase.co/functions/v1/ai-generate-image \
  -H "Authorization: Bearer [user-jwt-token]" \
  -H "Content-Type: application/json" \
  -d '{
    "payload": {
      "prompt": "   "
    }
  }'
```

**Expected:** 400 Bad Request with `error: "missing_or_invalid_payload"`

### 8. Error Response Format Test

**Verify all errors follow standardized format:**

Test various error scenarios and verify responses match:
```json
{
  "error": "error_code",
  "message": "Human-readable message",
  "feature": "recipe_package",  // when applicable
  "details": {}  // when applicable
}
```

## End-to-End Testing

### Complete Flow Test

1. **Enqueue job** via `ai-generate-image`
2. **Verify job** appears in `generation_jobs` with status `pending`
3. **Wait for worker** to pick up job (check `process-generation-jobs` logs)
4. **Verify job** status changes to `processing`, then `completed`
5. **Verify result** contains image URL in `result` JSONB field
6. **Verify quota** was consumed (check user usage records)

**Script:**
```bash
#!/bin/bash
# End-to-end test script

PROJECT_URL="https://[project-ref].supabase.co"
TOKEN="[user-jwt-token]"

echo "1. Enqueuing job..."
RESPONSE=$(curl -s -X POST "${PROJECT_URL}/functions/v1/ai-generate-image" \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "feature": "recipe_package",
    "payload": {"prompt": "A delicious chocolate cake"}
  }')

JOB_ID=$(echo $RESPONSE | jq -r '.job_id')
echo "Job ID: ${JOB_ID}"

echo "2. Checking job status..."
sleep 2

# Query database for job status
# (This would require database access or a status endpoint)

echo "3. Waiting for processing..."
sleep 30

echo "4. Verifying completion..."
# Check job status again
```

## Integration Testing

### Test with Worker Function

Ensure the worker function can process jobs created by `ai-generate-image`:

1. Enqueue job via `ai-generate-image`
2. Monitor `process-generation-jobs` logs
3. Verify job is picked up and processed
4. Verify image is generated and stored
5. Verify quota is consumed

### Test with Client Application

Test from your React Native app:

1. Call the function from your app
2. Poll for job status
3. Display generated image when complete
4. Handle errors appropriately

## Load Testing

### Test Rate Limiting Under Load

```bash
# Use a tool like Apache Bench or wrk
ab -n 100 -c 10 \
  -H "Authorization: Bearer [token]" \
  -H "Content-Type: application/json" \
  -p payload.json \
  https://[project-ref].supabase.co/functions/v1/ai-generate-image
```

Monitor:
- Rate limit enforcement
- Database connection pool
- Function execution time
- Error rates

## Monitoring During Tests

While running tests, monitor:

1. **Function logs:**
   ```bash
   supabase functions logs ai-generate-image --tail
   ```

2. **Database:**
   ```sql
   -- Watch job queue
   SELECT * FROM generation_jobs 
   WHERE job_type = 'image' 
   ORDER BY created_at DESC 
   LIMIT 10;
   ```

3. **Rate limits:**
   ```sql
   SELECT * FROM rate_limits 
   WHERE scope LIKE 'user:%' 
   ORDER BY window DESC 
   LIMIT 10;
   ```

## Test Data Cleanup

After testing, clean up test data:

```sql
-- Remove test jobs (be careful in production!)
DELETE FROM generation_jobs 
WHERE job_type = 'image' 
  AND created_at > NOW() - INTERVAL '1 hour'
  AND metadata->>'test' = 'true';  -- If you tag test jobs

-- Clean up rate limits (they auto-cleanup, but you can force it)
SELECT cleanup_rate_limits();
```

## Continuous Testing

Set up automated testing:

1. **Unit tests** in CI/CD pipeline
2. **Integration tests** against staging environment
3. **Smoke tests** after deployment
4. **Monitoring alerts** for production issues

## Troubleshooting Test Failures

### Common Issues

1. **401 Unauthorized**
   - Check JWT token is valid
   - Verify token hasn't expired
   - Ensure user exists in auth.users

2. **429 Rate Limit**
   - Wait 1 minute for rate limit window to reset
   - Or use a different user token

3. **402 Quota Exhausted**
   - Use a user with available quota
   - Or reset user's quota in test environment

4. **500 Server Error**
   - Check function logs for details
   - Verify database connectivity
   - Check shared dependencies exist

5. **Job Not Processing**
   - Verify `process-generation-jobs` function is deployed
   - Check worker function logs
   - Verify database trigger is active



