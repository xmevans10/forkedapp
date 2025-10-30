# Zustand Stores

| File | What it does | Notes |
| --- | --- | --- |
| [stores/index.ts](../../stores/index.ts) | Barrel export for store hooks. | Enables `@stores` alias. |
| [stores/authStore.ts](../../stores/authStore.ts) | Manages Supabase session/user, schema health, loading states. | Persists trimmed session in SecureStore, syncs Sentry user context, listens to `onAuthStateChange`. |
| [stores/recipeStore.ts](../../stores/recipeStore.ts) | Core recipe state: AI generation, saved recipes, likes, sync queue, migrations. | Persists to AsyncStorage; cookbook deduplication is by recipe title (risk for duplicates). |
| [stores/notificationStore.ts](../../stores/notificationStore.ts) | Notification list/unread state with pagination. | Handles `PGRST202` gracefully when functions missing. |
| [stores/socialStore.ts](../../stores/socialStore.ts) | Follow relationships with optimistic updates and persistence. | Stores following IDs and exposes `isFollowingUser`. |
| [stores/__tests__/recipeStore.test.ts](../../stores/__tests__/recipeStore.test.ts) | Tests generation happy path using mocks. | Limited coverage of error/edge cases. |
