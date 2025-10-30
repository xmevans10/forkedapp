# Navigation

Navigation is powered by **Expo Router**, so filesystem structure defines routes. `_layout.tsx` wraps everything in a stack and applies auth guards.

## Route Map

| Group | Routes | Purpose |
| --- | --- | --- |
| Root stack (`app/_layout.tsx`) | `auth`, `(tabs)`, `recipe/[id]`, `recipe-preview`, `generating`, `searchresults`, `reset-password`, `edit-profile`, `diagnostics`, `settings/*`, `user/[username]`, `followers-following/[userId]` | Declared with headers disabled; guard redirects based on auth state. |
| Tabs (`app/(tabs)/`) | `index`, `cookbook`, `create`, `notifications`, `profile` | Main app navigation; custom styling and notification badge. |
| Settings stack (`app/settings/`) | `index`, `account`, `preferences`, `security`, `support`, `about` | Nested stack for settings subpages; accessible via profile gear icon. |

## Auth Guard Behaviour

- `useAuthStore` initialises in `_layout.tsx`; until `isInitialized` is true the screen shows a loading indicator.
- `useSegments()` identifies whether the path is inside `(tabs)`; unauthenticated users are redirected to `/auth`.
- Authenticated users landing on unknown routes (e.g., deep link) are redirected into `/ (tabs)` unless the route is whitelisted (settings, diagnostics, recipe modals).
- Guarded routes list should stay in sync with new screens—currently hard-coded array in `_layout.tsx`.

## Deep Linking

- Schemes: `forked://`, `com.forked.app://`, and `exp+forked://` (dev) configured in `app.config.ts`, Info.plist, and AndroidManifest.
- `expo-linking` is used for share links but full deep link handlers (e.g., open recipe detail from URL) are still TODO.

## Navigation Utilities

- Screens use `useRouter()` / `router.push` for programmatic navigation.
- `useLocalSearchParams()` plucks route params in detail, user profile, followers list, etc.
- Tabs use Ionicons from `@expo/vector-icons`; notifications tab shows badge via `Badge` component.

## Considerations

- Keep protected route list centralised to avoid missing new screens.
- Add explicit linking config if marketing URLs (e.g., `forked.app/recipe/<id>`) are introduced.
- Diagnostics route currently sits at root level; ensure it remains behind auth if exposing sensitive data.

See the Mermaid diagram in [Project Cheatsheet](../PROJECT_CHEATSHEET.md#high-level-architecture) for a visual flow.
