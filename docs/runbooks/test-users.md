# Test Users Runbook

## Overview

Test users are seeded into the staging environment to validate subscription and quota logic. These users have deterministic credentials and entitlements for automated testing.

## Test User Accounts

| Email | UUID | Tier | Recipes | Images | Status | Password |
|-------|------|------|---------|--------|--------|----------|
| test-free@fyp.app | 550e8400-e29b-41d4-a716-446655440001 | free | 10 | 3 | active | TestPass123! |
| test-plus@fyp.app | 550e8400-e29b-41d4-a716-446655440002 | plus | 50 | 20 | active | TestPass123! |
| test-pro@fyp.app | 550e8400-e29b-41d4-a716-446655440003 | pro | 200 | 100 | active | TestPass123! |
| test-trial@fyp.app | 550e8400-e29b-41d4-a716-446655440004 | pro | 50 | 25 | trialing | TestPass123! |

## Seeding Instructions

### Automated (Recommended)

```bash
# Reset staging database and apply all migrations + seeds
supabase db reset --linked

# Verify users exist
supabase db inspect --db-url="$(supabase db url --linked)"
```

### Manual SQL Execution

```bash
# Connect to staging database
psql "$(supabase db url --linked)"

# Execute seed script
\i supabase/seeds/entitlements_seed.sql
```

## Validation Tests

### Subscription Validation

1. **Free user attempts Pro feature** → Should receive 402 "pro_subscription_required"
2. **Plus user attempts Pro feature** → Should receive 402 "pro_subscription_required"
3. **Pro user accesses Pro feature** → Should succeed (200)
4. **Trial user accesses Pro feature** → Should succeed during trial period

### Quota Validation

1. **Free user exceeds 10 recipes** → Should receive 402 quota exceeded
2. **Plus user exceeds 50 recipes** → Should receive 402 quota exceeded
3. **Pro user never exceeds quota** → Unlimited recipes
4. **Image quotas** → Validate based on tier limits

### UI Testing

1. Login as each tier and attempt Pro features
2. Verify correct banners appear (paywall vs rate limit)
3. Test quota exceeded flows
4. Confirm analytics events fire correctly

## Credentials Storage

**🔐 Secure Storage:** Test credentials are stored in 1Password vault.

- **Vault:** FYP Development
- **Item:** Test User Credentials
- **Link:** [1Password Test Users](https://vault.1password.com/placeholder)

Never commit actual passwords or API keys to version control.

## Cleanup

After testing completes, remove test users:

```sql
-- Remove test entitlements
DELETE FROM public.user_entitlements
WHERE user_id IN (
  '550e8400-e29b-41d4-a716-446655440001',
  '550e8400-e29b-41d4-a716-446655440002',
  '550e8400-e29b-41d4-a716-446655440003',
  '550e8400-e29b-41d4-a716-446655440004'
);

-- Remove test profiles
DELETE FROM public.users
WHERE id IN (
  '550e8400-e29b-41d4-a716-446655440001',
  '550e8400-e29b-41d4-a716-446655440002',
  '550e8400-e29b-41d4-a716-446655440003',
  '550e8400-e29b-41d4-a716-446655440004'
);

-- Remove test auth users
DELETE FROM auth.users
WHERE id IN (
  '550e8400-e29b-41d4-a716-446655440001',
  '550e8400-e29b-41d4-a716-446655440002',
  '550e8400-e29b-41d4-a716-446655440003',
  '550e8400-e29b-41d4-a716-446655440004'
);
```

## Monitoring

Monitor Supabase logs for subscription validation events:

```
subscription_denied
subscription_validation_failed
```

## Related Documentation

- [Security Testing Checklist](../SECURITY_TESTING_CHECKLIST.md)
- [Database Seeds](../supabase/seeds/README.md)
- [Subscription Validation](../OVERVIEW/NEXT_STEPS_HARDENING.md)

