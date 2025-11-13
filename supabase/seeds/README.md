# Database Seeds

This directory contains SQL seed scripts for populating test data in the database.

## entitlements_seed.sql

Creates test users with different subscription tiers for validating quota and subscription logic.

### Test Users

| Email | Tier | Recipes Quota | Images Quota | Status |
|-------|------|---------------|--------------|--------|
| test-free@fyp.app | free | 10 | 3 | active |
| test-plus@fyp.app | plus | 50 | 20 | active |
| test-pro@fyp.app | pro | 200 | 100 | active |
| test-trial@fyp.app | pro | 50 | 25 | trialing |

### Authentication Credentials

**⚠️ WARNING: These are test credentials only. Never use in production.**

Store actual login credentials securely (e.g., 1Password vault link: [Test User Credentials](https://vault.1password.com/placeholder)).

Default password for all test users: `TestPass123!`

### Running the Seed

```bash
# Connect to your staging database
psql "postgresql://[connection-string]"

# Run the seed script
\i supabase/seeds/entitlements_seed.sql
```

Or via Supabase CLI:
```bash
supabase db reset --linked
supabase db push
```

### Usage

Use these test accounts to validate:

1. **Free tier users** cannot access Pro features (should get 402)
2. **Plus tier users** cannot access Pro features (should get 402)
3. **Pro tier users** can access all features
4. **Trial users** have Pro access for limited time

### Cleanup

To remove test users after testing:

```sql
DELETE FROM public.user_entitlements WHERE user_id IN (
  '550e8400-e29b-41d4-a716-446655440001',
  '550e8400-e29b-41d4-a716-446655440002',
  '550e8400-e29b-41d4-a716-446655440003',
  '550e8400-e29b-41d4-a716-446655440004'
);

DELETE FROM public.users WHERE id IN (
  '550e8400-e29b-41d4-a716-446655440001',
  '550e8400-e29b-41d4-a716-446655440002',
  '550e8400-e29b-41d4-a716-446655440003',
  '550e8400-e29b-41d4-a716-446655440004'
);

DELETE FROM auth.users WHERE id IN (
  '550e8400-e29b-41d4-a716-446655440001',
  '550e8400-e29b-41d4-a716-446655440002',
  '550e8400-e29b-41d4-a716-446655440003',
  '550e8400-e29b-41d4-a716-446655440004'
);
```

