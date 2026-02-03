# Migration Plan (Legacy → `apps/mobile/`)

This repo now contains:
- **Legacy app**: current Expo app at repo root (kept intact during rebuild)
- **New app**: `apps/mobile/` (the future App Store build target)

## Phase 0 — Safety & parity groundwork

- Keep Supabase backend as the single source of truth (auth/db/storage/functions).
- Lock down any internal Edge Functions so they are only callable by trusted automation:
  - Require `Authorization: Bearer <SUPABASE_SERVICE_ROLE_KEY>` for internal endpoints.
  - Do not ship any client-side secrets.

## Phase 1 — MVP rebuild in `apps/mobile/`

Ship-ready MVP (iOS):
- Auth: email/password + Apple sign-in
- Session persistence via SecureStore
- Feed → recipe detail
- Like/save/share
- Create → generate recipe via job queue → save draft
- Publish draft → appears on feed
- Paywall + IAP + server-side receipt validation
- Sentry crash reporting

## Phase 2 — Switch builds to the new app

1) Ensure `apps/mobile/app.config.ts` matches the shipping app identifiers:
   - bundle ID: `com.forkedapp.app`
   - URL scheme: `forked`
2) Update EAS project config (if needed) to build from `apps/mobile/`.
3) Run TestFlight QA using the checklist in `apps/mobile/RELEASE_CHECKLIST.md`.
4) Submit the `apps/mobile/` build to App Review.

## Phase 3 — Deprecate legacy safely

- Freeze legacy feature development.
- Keep legacy only for reference until:
  - crash rate and key funnels are stable on the new app
  - subscriptions/entitlements behave correctly in production
- Then archive/remove legacy UI code (optional) while keeping `supabase/` as shared backend source.

