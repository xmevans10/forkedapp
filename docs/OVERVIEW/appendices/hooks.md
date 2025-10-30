# Hooks Directory

| File | What it does | Notes |
| --- | --- | --- |
| [hooks/index.ts](../../hooks/index.ts) | Barrel export for custom hooks. | Simplifies `@hooks` imports. |
| [hooks/useDrafts.ts](../../hooks/useDrafts.ts) | Merges Supabase drafts with locally pending recipes. | Triggers `processSyncQueue` and dedupes synced drafts by `db_id`. |
| [hooks/useRecipeCounts.ts](../../hooks/useRecipeCounts.ts) | Fetches published/draft/local counts for UI badges. | Calls Supabase count queries and reconciles with local store; logs drift warnings. |
| [hooks/useQuotaState.ts](../../hooks/useQuotaState.ts) | Exposes Gemini quota status + auto-refresh option. | Returns `isAllowed`, `nextRetryTime`, and manual `refresh`. |
| [hooks/useRecipeAnimations.ts](../../hooks/useRecipeAnimations.ts) | Collection of animation helpers (parallax, tab indicator, like bounce, fade-in). | Returns animated styles for re-use in cards, headers, lists. |
