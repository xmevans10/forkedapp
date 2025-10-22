# Project Rules

## Supabase Project ID
**CRITICAL**: Always use Supabase project ID `xfredxwoohlabzvopfkw` (starts with 'x') for this project.

## Migration Rules
- Always verify you're using the correct project ID before applying any migrations
- Check `mcp_supabase_list_projects` to confirm the correct project
- The correct project should be named "xanman1000's Project" and start with 'x'

## Error Prevention
This rule exists because applying migrations to the wrong database can cause:
- Data loss or corruption
- Schema mismatches
- Runtime errors in the application
- Inconsistent state between code and database

## Verification Steps
Before any Supabase operation:
1. Run `mcp_supabase_list_projects`
2. Confirm you're using `xfredxwoohlabzvopfkw`
3. Verify the project name is "xanman1000's Project"