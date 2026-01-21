# Staging Database Reset

## Overview

This document describes how to reset the Supabase database in staging environments using `supabase db reset`.

## When to Use

Use `supabase db reset` in staging environments when:

- Testing new migrations from scratch
- Verifying migration idempotency
- Resetting to a clean state after schema changes
- Debugging migration issues
- Preparing for a fresh deployment test

## Warning

⚠️ **Data Loss**: Running `supabase db reset` will **permanently delete all data** in the database. This includes:
- All user records
- All recipes and content
- All usage logs and analytics
- All subscription and billing data
- All other application data

**Never run this command in production environments.**

## Prerequisites

- Supabase CLI installed and configured
- Access to the staging Supabase project
- Local Supabase instance running (for local development) OR linked to remote staging project

## Commands

### Local Development

For local Supabase instances:

```bash
# Reset local database (applies all migrations from scratch)
supabase db reset

# Reset and seed with test data (if seeds are configured)
supabase db reset --seed
```

### Remote Staging

For remote staging projects, you typically need to:

1. Link to the remote project (if not already linked):
   ```bash
   supabase link --project-ref <your-project-ref>
   ```

2. **Note**: Direct `db reset` on remote projects is typically restricted for safety. Instead:
   - Use the Supabase dashboard to reset the database
   - Or use `supabase db push` to apply migrations incrementally
   - Or contact your team lead for staging reset procedures

## What Happens During Reset

1. **Drops all tables, functions, and other database objects**
2. **Applies all migrations** in chronological order from `supabase/migrations/`
3. **Runs seed files** (if `--seed` flag is used) from `supabase/seeds/`
4. **Recreates the database schema** from scratch

## Verification

After resetting, verify the database state:

```bash
# Check migration status
supabase migration list

# Verify functions exist
supabase functions list

# Test database connection
supabase db ping
```

## Best Practices

1. **Always backup** important staging data before resetting (if needed for testing)
2. **Test migrations locally** before applying to staging
3. **Verify idempotency** - migrations should be safe to re-run
4. **Document any manual steps** required after reset (e.g., setting up test users)
5. **Coordinate with team** before resetting shared staging environments

## Related Documentation

- [Supabase CLI Documentation](https://supabase.com/docs/reference/cli)
- [Supabase Migrations Guide](https://supabase.com/docs/guides/cli/local-development#database-migrations)
- [Local Development Setup](../OVERVIEW/README.md)


