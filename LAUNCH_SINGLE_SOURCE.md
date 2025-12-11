## Launch Single Source of Truth

### Sources
- `LAUNCHSPRINT.md`
- `TEST_FAILURES_ANALYSIS.md`
- `CODEX_INVESTIGATION_PROMPT.md`
- `.cursor/rules/testing.mdc`

### Product & Stack Snapshot
- Expo 54 / React Native 0.81, Expo Router 6, NativeWind; Zustand + Supabase JS for state/data.
- Superwall paywall for `upgrade_pro` conversion; unified AI job queue (Flux images, Gemini text).
- Core objective: reliable quota + paywall loop for recipe generation and hero images.

### Environment & Build Essentials
- Required env: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_SUPERWALL_API_KEY`, `EXPO_PUBLIC_APPLE_SERVICES_ID` (default `com.forked.app.auth`), `EXPO_PUBLIC_SENTRY_DSN`, `BFL_API_KEY`.
- Commands: `npm install`; `npx expo start --dev-client`; `npx expo prebuild` + `npx pod-install` for iOS; `npm run android` for Android.
- Supabase local (optional): `supabase start`; deploy/serve functions for queue jobs as needed.

### Current Risks & Outstanding Launch Items
- Superwall placement `upgrade_pro` still needs real template/copy; env key must be set or paywall is disabled (warns at runtime).
- Quota change: free tier now **7 recipes per ISO week** (reset Monday UTC). Verify RPCs, entitlements defaults, Stripe downgrade path, and client copy match.
- Storage hardening shipped: recipe-images bucket limited to owner folder or service role. Confirm rollout in all envs and ensure service-role paths still work.
- Keep AI/provider secrets out of bundle (already moved to edge functions); maintain diagnostics without leaking keys.

### Test Status & Remediation (21% failures)
- Blocking mocks: add `useDraftsData` mock in `app/(tabs)/__tests__/cookbook.test.tsx`.
- Profile tests: resolve `ProfileScreen` import by mocking heavy deps (`FlashList`, `expo-image`, safe-area) or mocking `@components/profile`.
- Text casing: `Text` defaults `lowercase=true`; either pass `lowercase={false}` in `CookingStatsCard` or update expectations.
- `useRecipeCounts`: ensure calls to `getDraftRecipes`/`getPublishedRecipes`, state updates after async, and `refetch` re-runs fetchers.
- Testing rules: run `npm test` baseline, prefer watch for dev, prioritize billing/quota/analytics paths; don’t commit with red suites.

### Release & Operational Readiness
- Preflight: `npm run lint`; targeted Jest suites above; `npm run smoke-test`.
- Observability: Sentry initialized; add alerts for job queue lag, RPC/quota errors, storage policy denials. Edge functions use structured logs; add runbooks.
- Rollback/kill-switches: `VISUAL_EXTRACTION_V2`, Superwall API key presence. Plan staged rollout with quick disable path.

### Next Actions (2-week window)
- [x] Days 1-2: Fix mocks/casing and `useRecipeCounts`; rerun targeted Jest files. _(Completed Dec 10, 2025 — cookbook/profile mocks added, CookingStatsCard casing corrected, useRecipeCounts fetch/refetch verified with targeted Jest suites)_
- [ ] Days 3-4: Validate weekly quota end-to-end (RPC + entitlements + Stripe/webhooks) and confirm client messaging.
- [ ] Days 5-6: Publish Superwall placement + env keys; run sandbox purchase flow.
- [ ] Days 7-8: Wire alerts/runbooks for queue/quota/storage errors.
- [ ] Days 9-10: Accessibility/safe-area pass on key screens; profile foreground hooks for perf.
- [ ] Days 11-14: Release rehearsal (EAS build/submit), staged rollout plan, final smoke + lint + tests.
