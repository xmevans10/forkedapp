# App Screens & Routes

| File | What it does | Notes |
| --- | --- | --- |
| [app/_layout.tsx](../../app/_layout.tsx) | Loads global providers (fonts, theme, safe area, gesture handler) and wraps the Expo Router stack. | Initialises Sentry, runs auth store bootstrap, migrates offline drafts once per user, watches NetInfo to resume sync queue, and enforces auth guards. |
| [app/index.tsx](../../app/index.tsx) | Landing stub that redirects users after auth check. | Shows a spinner until `useAuthStore` initialises, then sends to `/auth` or `/(tabs)`. |
| [app/auth.tsx](../../app/auth.tsx) | Sign-in/up hub with Google, Apple, and email flows. | Toggles between social buttons and `EmailAuthForm`; on success navigates into tabs. |
| [app/reset-password.tsx](../../app/reset-password.tsx) | Email-based password reset request. | Validates address, calls `resetPassword`, and provides success/failure feedback. |
| [app/generating.tsx](../../app/generating.tsx) | Animated progress screen during AI generation. | Reacts to `recipeStore` progress; auto-routes to `/recipe/current` on completion or handles retry on error. |
| [app/recipe-preview.tsx](../../app/recipe-preview.tsx) | Edit and publish draft recipes. | Hydrates from store or URL params, lets users tweak metadata, then calls `createRecipe`. |
| [app/recipe/[id].tsx](../../app/recipe/%5Bid%5D.tsx) | Full recipe detail view with tabs for ingredients, steps, comments. | Fetches from Supabase when needed, supports like/save/remix/comment, and exposes edit/delete actions for owners. |
| [app/searchresults.tsx](../../app/searchresults.tsx) | Advanced search results screen. | Invokes `searchRecipes` RPC with filters, handles empty/error states, and links back to detail. |
| [app/edit-profile.tsx](../../app/edit-profile.tsx) | Profile editor for display name, bio, links, avatar. | Uses Supabase storage upload utilities and updates `authStore`. |
| [app/diagnostics.tsx](../../app/diagnostics.tsx) | Developer diagnostics dashboard. | Surfaces quota state, schema health, and syncing tools for support/debugging. |
| [app/followers-following/[userId].tsx](../../app/followers-following/%5BuserId%5D.tsx) | List of followers or following users with pagination. | Calls `getFollowers` / `getFollowing` and provides quick navigation to profiles. |
| [app/user/[username].tsx](../../app/user/%5Busername%5D.tsx) | Public profile for another user. | Handles follow/unfollow with `socialStore`, recipe grid, stats, share action; redirects if viewing self. |
| [app/(tabs)/_layout.tsx](../../app/(tabs)/_layout.tsx) | Configures the bottom tab navigator. | Custom styling, Ionicons, and notifications badge via `useNotificationStore`. |
| [app/(tabs)/index.tsx](../../app/(tabs)/index.tsx) | Home feed (“For You” vs “Following”). | Fetches feeds with `getRecipeFeed`/`getFollowingFeed`, integrates search modal, like/save/remix actions, and FlashList infinity scroll. |
| [app/(tabs)/cookbook.tsx](../../app/(tabs)/cookbook.tsx) | Drafts & published recipe manager. | Combines Supabase drafts with local pending items (`useDrafts`), supports publish/delete/remix and displays banners. |
| [app/(tabs)/create.tsx](../../app/(tabs)/create.tsx) | AI/manual recipe creation workspace. | Toggles between AI prompt (`AIRecipeForm` + `ExampleChips`) and manual form, shows trending recipes, and handles quota banners. |
| [app/(tabs)/notifications.tsx](../../app/(tabs)/notifications.tsx) | Notifications inbox. | Uses `notificationStore` for fetch/mark read, includes empty/error states, and mark-all-read CTA. |
| [app/(tabs)/profile.tsx](../../app/(tabs)/profile.tsx) | Authenticated user profile dashboard. | Displays stats (`useRecipeCounts`), recipe and liked grids, bio area, and settings entry. |
| [app/settings/_layout.tsx](../../app/settings/_layout.tsx) | Nested stack for settings routes. | Hides headers and allows shared styling across subpages. |
| [app/settings/index.tsx](../../app/settings/index.tsx) | Settings landing page. | Lists navigation cards for account, preferences, security, support, about, diagnostics/debug tools. |
| [app/settings/account.tsx](../../app/settings/account.tsx) | Account management (edit profile, sign out, delete). | Presents destructive action modal and links back into profile editing. |
| [app/settings/preferences.tsx](../../app/settings/preferences.tsx) | Theme and feature toggles. | Controls theme persistence, experimental flags, and quota reset helpers. |
| [app/settings/security.tsx](../../app/settings/security.tsx) | Password update form. | Validates entries and calls `updatePassword`; optional visibility toggle. |
| [app/settings/support.tsx](../../app/settings/support.tsx) | Support contact channels. | Provides email links, FAQ placeholders, logging toggles. |
| [app/settings/about.tsx](../../app/settings/about.tsx) | App credits and policy links. | Shows version, placeholder URLs, and friendly footer copy. |

> Expo Router maps files automatically. Modal routes (`generating`, `recipe-preview`, etc.) are registered via `_layout.tsx`.
