# Native Bridges & Platform Config

Although written in TypeScript, the app leans on several native-facing modules via Expo and community packages.

## Expo Modules

| Module | Purpose | Notes |
| --- | --- | --- |
| `expo-secure-store` | Persist auth sessions and theme preferences securely. | `authStore` trims session payload to satisfy 2 KB limit. |
| `expo-auth-session` | Google OAuth browser flow. | Combined with Google Sign-In native SDK for persistent login. |
| `expo-apple-authentication` | Apple sign-in button/flow on iOS. | Requires `usesAppleSignIn` flag (enabled in `app.config.ts`). |
| `expo-image-picker` | Select avatar images from gallery. | Used in `edit-profile`; requests runtime permission. |
| `expo-image-manipulator` | Resize/compress avatars before upload. | Converts image to manageable size prior to Supabase storage upload. |
| `expo-image` | Efficient image rendering with caching. | Wrapped by `OptimizedImage` to leverage Supabase transformations. |
| `expo-file-system` | Download Flux-generated images before upload. | Required for storing AI-generated imagery in Supabase buckets. |
| `expo-sharing` | Share profile URLs or images. | Used in `user/[username].tsx`. |
| `expo-haptics`, `expo-linear-gradient`, `expo-blur` | UI polish (haptics, gradients, blur). | Optional enhancements in buttons/cards. |
| `expo-linking`, `expo-web-browser` | Deep link helpers and opening external URLs (Stripe checkout). | Paywall flows open Stripe Hosted Checkout via WebBrowser. |

## Community Packages

| Package | Purpose | Notes |
| --- | --- | --- |
| `@react-native-google-signin/google-signin` | Native Google auth tokens on Android/iOS. | Ensure SHA fingerprints configured; Info.plist contains reverse client ID. |
| `@react-native-async-storage/async-storage` | Persistent storage for drafts, quota state, social data. | Wrapped by Zustand `persist` middleware. |
| `@react-native-community/netinfo` | Detect connectivity changes. | `_layout.tsx` uses it to resume sync queue when online. |
| `@shopify/flash-list` | High-performance list for feed and grids. | Mocked in Jest setup for reliability. |
| `@shopify/react-native-skia` | Used by certain skeleton/animation components. | Mocked in tests to avoid native dependency. |
| `@sentry/react-native` | Crash reporting (optional). | Initialised only if `SENTRY_DSN` provided. |

## Platform Configuration

- **URL Schemes**: `forked`, `com.forked.app`, `exp+forked` registered in `app.config.ts`, Info.plist, and Android manifest for deep linking and OAuth callbacks.
- **Permissions**:
  - iOS Info.plist includes camera/microphone/photo library usage descriptions.
  - Android manifest requests internet, read/write external storage, microphone, vibrate, overlay permissions. Review storage permissions for Android 13+ (scoped storage may suffice).
- **New Architecture**: `app.config.ts` sets `newArchEnabled: true`; Info.plist toggles `RCTNewArchEnabled`.
- **Edge-to-Edge**: Android manifest enables edge-to-edge (`edgeToEdgeEnabled=true`) and disables predictive back for now.

## Outstanding Considerations

- **Superwall Integration**: Current implementation is a stub that proxies to Stripe checkout. When adopting the official SDK, ensure native setup (entitlements, method swizzling) is configured.
- **Push Notifications**: Feature flag exists (`ENABLE_PUSH_NOTIFICATIONS`) but no Expo Notifications setup yet—plan for permission requests and device token handling before toggling.
- **Expo Sharing**: Requires native share sheet support; confirm platform-specific limitations (Android < 11 restrictions).
- **Google Sign-In**: Validate release keystore fingerprints and ensure config files are checked in for production builds.
- **Storage Permissions**: Flux image workflow relies on `fetch` + Supabase upload; re-evaluate need for WRITE_EXTERNAL_STORAGE on modern Android versions.
