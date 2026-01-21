# AI Generate Image Edge Function - Monitoring Guide

## Overview

This document outlines monitoring strategies for the `ai-generate-image` edge function to ensure reliable operation and early detection of issues.

## Key Metrics to Monitor

### 1. Job Enqueue Rate

**What to track:**
- Number of successful job enqueues per minute/hour
- Success rate (enqueued vs. rejected)

**How to monitor:**
```sql
-- Jobs enqueued in the last hour
SELECT 
  COUNT(*) as jobs_enqueued,
  COUNT(DISTINCT user_id) as unique_users,
  AVG(EXTRACT(EPOCH FROM (NOW() - created_at))) as avg_age_seconds
FROM generation_jobs
WHERE job_type = 'image'
  AND created_at > NOW() - INTERVAL '1 hour';
```

**Alert threshold:**
- Alert if enqueue rate drops below 50% of normal baseline
- Alert if zero jobs enqueued for > 5 minutes during business hours

### 2. Quota Block Rate

**What to track:**
- Number of quota blocks per minute/hour
- Breakdown by reason (quota_exhausted, billing_delinquent, user_banned, rate_limited)

**How to monitor:**
```bash
# In function logs, search for generation_blocked_quota events
supabase functions logs ai-generate-image | grep "generation_blocked_quota"
```

Or query structured logs if using a log aggregation service:
```json
{
  "ev": "generation_blocked_quota",
  "uid": "hashed_user_id",
  "feature": "recipe_package",
  "reason": "quota_exhausted",
  "tier": "free"
}
```

**Alert threshold:**
- Alert if quota block rate > 30% of requests (may indicate billing issues)
- Alert if billing_delinquent blocks spike (payment processing issues)

### 3. Rate Limit Hit Rate

**What to track:**
- Number of 429 responses (rate limit exceeded)
- Which users are hitting limits most frequently

**How to monitor:**
```sql
-- Rate limit entries in the last hour
SELECT 
  scope,
  count,
  window
FROM rate_limits
WHERE scope LIKE 'user:%'
  AND window > EXTRACT(EPOCH FROM NOW() - INTERVAL '1 hour')::bigint / 60
ORDER BY count DESC;
```

**Alert threshold:**
- Alert if rate limit hit rate > 20% of requests (may need to adjust limits)
- Alert if specific users consistently hit limits (potential abuse)

### 4. Subscription Validation Failures

**What to track:**
- Number of 402 responses (pro_subscription_required)
- Users attempting to access premium features without subscription

**How to monitor:**
```bash
supabase functions logs ai-generate-image | grep "pro_subscription_required"
```

**Alert threshold:**
- Alert if subscription validation failures spike (may indicate subscription sync issues)

### 5. Job Processing Status

**What to track:**
- Jobs stuck in "pending" status
- Average time from enqueue to completion
- Job failure rate

**How to monitor:**
```sql
-- Jobs stuck in pending > 5 minutes
SELECT 
  id,
  user_id,
  prompt,
  created_at,
  EXTRACT(EPOCH FROM (NOW() - created_at)) / 60 as minutes_stuck
FROM generation_jobs
WHERE job_type = 'image'
  AND status = 'pending'
  AND created_at < NOW() - INTERVAL '5 minutes'
ORDER BY created_at ASC;
```

```sql
-- Average processing time
SELECT 
  AVG(EXTRACT(EPOCH FROM (completed_at - created_at))) as avg_processing_seconds,
  COUNT(*) as total_completed,
  COUNT(*) FILTER (WHERE status = 'failed') as total_failed,
  COUNT(*) FILTER (WHERE status = 'failed')::float / COUNT(*) * 100 as failure_rate_percent
FROM generation_jobs
WHERE job_type = 'image'
  AND created_at > NOW() - INTERVAL '24 hours'
  AND completed_at IS NOT NULL;
```

**Alert threshold:**
- Alert if jobs stuck in pending > 10 minutes
- Alert if failure rate > 10%
- Alert if average processing time > 5 minutes

### 6. Error Rate by Type

**What to track:**
- 400 errors (bad requests)
- 401 errors (authentication)
- 402 errors (payment/subscription)
- 403 errors (banned users)
- 429 errors (rate limits)
- 500 errors (server errors)

**How to monitor:**
```bash
# Count errors by status code
supabase functions logs ai-generate-image | \
  grep -E "status.*[45][0-9]{2}" | \
  awk '{print $NF}' | \
  sort | uniq -c
```

**Alert threshold:**
- Alert if 500 errors > 1% of requests
- Alert if 400 errors spike (may indicate client issues)
- Alert if 401 errors spike (authentication issues)

## Structured Log Events

The function emits structured JSON logs for key events:

### `image_generation_job_enqueued`
```json
{
  "ev": "image_generation_job_enqueued",
  "uid": "hashed_user_id",
  "job_id": "uuid",
  "feature": "recipe_package",
  "provider": "flux",
  "tier": "pro",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### `generation_blocked_quota`
```json
{
  "ev": "generation_blocked_quota",
  "uid": "hashed_user_id",
  "feature": "recipe_package",
  "tier": "free",
  "reason": "quota_exhausted",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

## Log Aggregation Setup

### Using Supabase Logs

View real-time logs:
```bash
supabase functions logs ai-generate-image --tail
```

View logs for a specific time range:
```bash
supabase functions logs ai-generate-image --since 1h
```

### Exporting to External Service

If using a log aggregation service (e.g., Datadog, LogRocket, Sentry):

1. Set up log forwarding from Supabase
2. Parse structured JSON logs
3. Create dashboards for key metrics
4. Set up alerts based on thresholds above

## Database Monitoring

### Rate Limits Table

Monitor rate limit table size and cleanup:
```sql
-- Check rate limit table size
SELECT COUNT(*) as total_entries
FROM rate_limits;

-- Check for old entries that should be cleaned up
SELECT COUNT(*) as stale_entries
FROM rate_limits
WHERE window < EXTRACT(EPOCH FROM NOW() - INTERVAL '2 hours')::bigint / 60;
```

The `cleanup_rate_limits()` function should run automatically, but verify it's working.

### Generation Jobs Table

Monitor table growth:
```sql
-- Table size and growth
SELECT 
  COUNT(*) as total_jobs,
  COUNT(*) FILTER (WHERE status = 'pending') as pending,
  COUNT(*) FILTER (WHERE status = 'processing') as processing,
  COUNT(*) FILTER (WHERE status = 'completed') as completed,
  COUNT(*) FILTER (WHERE status = 'failed') as failed
FROM generation_jobs
WHERE job_type = 'image';
```

## Alerting Recommendations

### Critical Alerts (Immediate Response)

1. **Function Down**: Zero successful requests for > 5 minutes
2. **High Error Rate**: 500 errors > 5% of requests
3. **Job Processing Failure**: Jobs stuck in pending > 15 minutes
4. **Database Connection Issues**: Multiple "Failed to verify quota" errors

### Warning Alerts (Investigate Soon)

1. **Quota Block Spike**: Quota blocks > 30% of requests
2. **Rate Limit Spike**: Rate limit hits > 20% of requests
3. **Processing Slowdown**: Average processing time > 3 minutes
4. **Subscription Sync Issues**: Subscription validation failures spike

### Info Alerts (Monitor Trends)

1. **High Usage**: Enqueue rate > 2x normal baseline
2. **New Provider Needed**: Consistent requests for unsupported providers
3. **User Behavior Changes**: Significant changes in request patterns

## Dashboard Queries

### Real-Time Status Dashboard

```sql
-- Current status snapshot
SELECT 
  'Last Hour' as period,
  COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '1 hour') as jobs_enqueued,
  COUNT(*) FILTER (WHERE status = 'pending' AND created_at > NOW() - INTERVAL '1 hour') as pending,
  COUNT(*) FILTER (WHERE status = 'completed' AND completed_at > NOW() - INTERVAL '1 hour') as completed,
  COUNT(*) FILTER (WHERE status = 'failed' AND completed_at > NOW() - INTERVAL '1 hour') as failed
FROM generation_jobs
WHERE job_type = 'image';
```

### User Activity Dashboard

```sql
-- Top users by job count (last 24 hours)
SELECT 
  user_id,
  COUNT(*) as job_count,
  COUNT(*) FILTER (WHERE status = 'completed') as completed,
  COUNT(*) FILTER (WHERE status = 'failed') as failed
FROM generation_jobs
WHERE job_type = 'image'
  AND created_at > NOW() - INTERVAL '24 hours'
GROUP BY user_id
ORDER BY job_count DESC
LIMIT 10;
```

## Performance Monitoring

### Response Time Tracking

Monitor function execution time:
```bash
# In logs, look for execution time patterns
supabase functions logs ai-generate-image | grep "execution_time"
```

### Database Query Performance

Monitor RPC call performance:
```sql
-- Check get_user_generation_context performance
SELECT 
  query,
  calls,
  total_exec_time,
  mean_exec_time,
  max_exec_time
FROM pg_stat_statements
WHERE query LIKE '%get_user_generation_context%'
ORDER BY total_exec_time DESC;
```

## Health Check Endpoint

Consider adding a health check endpoint (separate from the main function) that:
- Verifies database connectivity
- Checks rate limit table accessibility
- Validates shared dependencies
- Returns system status

This can be polled by monitoring services to detect issues early.


