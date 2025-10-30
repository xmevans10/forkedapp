# Apps & Entry Points

## Expo Application

The repository ships one Expo-managed React Native app. Startup flow:

1. **[`index.ts`](../../index.ts)** loads `expo-router/entry`, handing control to Expo Router.
2. **[`app/_layout.tsx`](../../app/_layout.tsx)** applies global providers:
   - Imports `global.css` (NativeWind), loads DM Sans via `useFonts`.
   - Wraps the tree with `GestureHandlerRootView`, `ThemeProvider`, `SafeAreaProvider`, and `ErrorBoundary`.
   - Initialises Sentry, kicks off `useAuthStore.initialize()` (which validates schema health and restores session).
   - Runs per-user draft migration (`migrateLocalDraftsToDb`) once, then processes sync queue when network connectivity resumes (NetInfo listener).
   - Guard logic redirects unauthenticated users away from `(tabs)` routes and forces authenticated users into tabs if they wander elsewhere.
   - Declares stack screens for tabs, detail, preview, settings, diagnostics, reset password, etc.

3. **[`app/(tabs)/_layout.tsx`](../../app/(tabs)/_layout.tsx)** defines the bottom tab navigator:
   - Tabs: Home (`index`), Cookbook, Create, Notifications, Profile.
   - Custom styling (height, colours) and notification badge using `useNotificationStore`.

## Expo Configuration

| Config | Highlights |
| --- | --- |
| [`app.config.ts`](../../app.config.ts) | Names and icons, new architecture enabled, deep link schemes (`forked`, `com.forked.app`), and runtime config via `extra` (Supabase URL/key, Gemini/Flux keys, Google OAuth IDs, Superwall key). |
| [`metro.config.js`](../../metro.config.js) | Wraps Expo defaults with `withNativeWind`, sets resolver aliases mirroring TS paths. |
| [`babel.config.js`](../../babel.config.js) | `babel-preset-expo` plus `module-resolver` for alias matching. |
| [`tsconfig.json`](../../tsconfig.json) | Strict TypeScript setup, `moduleResolution: bundler`, path aliases for `@components`, `@services`, etc. Scripts use a separate CommonJS tsconfig. |

## Platform Shells

- **Android** (`android/app/src/main/AndroidManifest.xml`):
  - Permissions: internet, read/write storage, microphone, vibration, overlay.
  - Intent filters for custom schemes (`forked`, `exp+forked`, `com.forked.app`).
  - Edge-to-edge configuration and splash theme from Expo.

- **iOS** (`ios/forked/Info.plist`):
  - URL schemes for app, Expo dev client, and Google OAuth.
  - Usage descriptions for camera, microphone, photo library (needed for image picker + Flux storage).
  - Enables new architecture via `RCTNewArchEnabled`, supports tablets.

## Routing Overview

- **Tabs** – Home feed, Cookbook, Create (AI/manual), Notifications, Profile.
- **Modal/Stack Screens** – `recipe/[id]`, `recipe-preview`, `generating`, `edit-profile`, `diagnostics`, `followers-following/[userId]`, `user/[username]`, `searchresults`, `reset-password`.
- **Settings stack** – `settings/index`, `account`, `preferences`, `security`, `support`, `about`. `_layout.tsx` hides headers for consistent look.
- **Diagnostics** – Dedicated route (`/diagnostics`) for schema/quota debugging.
- **Auth flow** – `/auth` and `/reset-password`, with redirect guard in `_layout.tsx`.
- **Fallback** – `app/index.tsx` is a redirect stub that waits for auth initialisation before re-routing.

For visual diagrams see [Navigation](./navigation.md).
