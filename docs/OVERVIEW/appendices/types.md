# Shared Types

| File | What it does | Notes |
| --- | --- | --- |
| [types/index.ts](../../types/index.ts) | Barrel export for shared types. | Re-exports database, billing, and convenience aliases. |
| [types/database.ts](../../types/database.ts) | Supabase-generated types for tables, RPC results, enums. | Includes recipe/feed/comment/user schemas and helper types. |
| [types/billing.ts](../../types/billing.ts) | Usage/billing event types (`UsageLog`, `UsageEventType`). | Matches `usage_logs` table schema. |
