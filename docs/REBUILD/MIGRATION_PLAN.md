# Migration Plan (Archived Rebuild Plan)

This repo ships from the Expo app at the repo root. The previously planned rebuild under `apps/mobile/` has been removed to avoid split shipping targets during the TestFlight/App Store push.

If/when a rebuild is reintroduced, use the phases below as a reference checklist (adjust paths/targets as needed).

## Phase 0 — Safety & parity groundwork

- Keep Supabase backend as the single source of truth (auth/db/storage/functions).
- Lock down any internal Edge Functions so they are only callable by trusted automation:
  - Require `Authorization: Bearer <SUPABASE_SERVICE_ROLE_KEY>` for internal endpoints.
  - Do not ship any client-side secrets.

## Phase 1 — MVP rebuild (future)

Ship-ready MVP (iOS):
- Auth: email/password + Apple sign-in
- Session persistence via SecureStore
- Feed → recipe detail
- Like/save/share
- Create → generate recipe via job queue → save draft
- Publish draft → appears on feed
- Paywall + IAP + server-side receipt validation
- Sentry crash reporting

## Phase 2 — Switch builds to the new app (future)

1) Ensure the new app config matches the shipping app identifiers (bundle ID, URL schemes, OAuth redirect, etc).
2) Update EAS project config to build the new target.
3) Run TestFlight QA using a release checklist.
4) Submit the new build to App Review.

## Phase 3 — Deprecate legacy safely

- Freeze legacy feature development.
- Keep legacy only for reference until:
  - crash rate and key funnels are stable on the new app
  - subscriptions/entitlements behave correctly in production
- Then archive/remove legacy UI code (optional) while keeping `supabase/` as shared backend source.
