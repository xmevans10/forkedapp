# MVP Scope (Archived Rebuild Scope)

Goal (historical): ship a smaller, understandable Expo / React Native iOS app while preserving the core product loop. The current shipping target is the app at the repo root; this scope doc is kept only as future-planning reference.

## Keep / Cut / Replace (high level)

| Area | Decision | Notes |
|---|---|---|
| Supabase (auth/db/storage/functions) | **Keep** | Core backend; aligns with zero‑trust client model. |
| Navigation | **Keep (Expo Router)** | Already in use; file-based routing is easiest to reason about. |
| Global state | **Replace (minimize)** | Prefer React Context for auth + small local state; avoid large Zustand slices unless clearly needed. |
| Recipe generation | **Keep (job queue)** | Use `enqueue-generation-job` + `get-generation-job-status` + worker; no model keys in client. |
| Feed + recipe detail | **Keep** | Minimum viable “browse → view → save/like/share”. |
| Social graph (follow/following) | **Later** | Ship without it unless it’s already stable + required. |
| Comments/reviews | **Later** | Adds complexity (realtime, moderation) and risk for v1. |
| Push notifications | **Should/Later** | Keep inbox screen if low effort; push registration can be v1.1. |
| Diagnostics/admin screens | **Cut from production** | Keep dev-only local checks; no privileged endpoints from client. |
| Skia/complex animations | **Cut** | Reduce native surface area and crash risk. |
| Analytics | **Keep minimal** | Sentry required; PostHog optional if it stays simple. |
| Paywall + IAP | **Later** | Reintroduce only after launch, with server-side receipt validation and a clean rollback path. |

## MVP-for-Release Priorities

### Must (TestFlight/App Store v1) — historical
- App boots reliably on iOS (dev client + release)
- Supabase auth: email/password + Apple sign-in
- Session persistence via SecureStore
- Explore feed: list recipes + recipe detail
- Like / Save / Share a recipe (share uses `recipe-share` link)
- Generate recipe flow (server-side AI via job queue) + save draft to Supabase
- Cookbook: drafts + saved (basic management)
- (Optional) Paywall + IAP purchase/restore + server receipt validation → entitlements
- Sentry crash reporting + basic error boundaries
- EAS config + iOS build settings ready (no builds executed automatically)

### Should (v1.1)
- Search
- Notifications inbox screen (DB-backed) + optional push token registration
- Basic onboarding (username + preferences)

### Later (v2+)
- Following feed + follow/unfollow
- Comments + replies + mentions
- Cooking history + stats
- Admin/diagnostics tools (strictly behind trusted automation / dev tooling)
- Bot recipe poster + automation UI
