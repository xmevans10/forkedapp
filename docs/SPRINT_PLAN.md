# Sprint Plan: TestFlight Readiness (Full Functionality, No Superwall)

## Goals
- Keep full functionality for TestFlight.
- Keep both Sentry and PostHog.
- Ensure entitlements and quota enforcement are stable end-to-end.
- Ship a stable TestFlight build with monitored analytics and clean docs.

## Assumptions
- Native Apple IAP via `react-native-iap` is already in use.
- Superwall is removed; paywall is custom (`/paywall` route).
- Supabase remains the source of truth for entitlements and quota.

## Sprint Timeline (2 weeks)

### Week 1 — Backend Verification & Entitlements
**Day 1–3: Receipt Validation & Entitlements**
- Confirm receipt validation function is deployed and returning `isPro`.
- Map Apple purchase status to `user_entitlements`.
- Add safety checks and clear error messages for failed verification.
- Preserve current quota enforcement flow (server-side).
**Day 4–7: Client Verification & Consistency**
- Verify subscription state updates write to Supabase (receipt validation).
- Confirm restore flow reflects entitlements and quota updates.

### Week 2 — Analytics, QA, Release
**Day 8–10: Analytics & Error Monitoring**
- Keep Sentry for crashes and performance tracing.
- Keep PostHog for product events: paywall shown, purchase started, purchase completed, restore.
- Verify no duplicate events or missing conversions.
- Validate Sentry release tracking and source maps.

**Day 11–12: End-to-End QA**
- Test purchase flow on device (sandbox account).
- Test upgrade/downgrade/expiration handling.
- Verify quota enforcement post-purchase.
- Test offline, slow network, and retry scenarios.

**Day 13–14: TestFlight Release**
- Cut a TestFlight build (EAS).
- Verify TestFlight metadata and crash-free sessions.
- Track PostHog conversion funnel for first cohort.
- Prepare a short feedback survey for testers.

## Deliverables
- Native IAP entitlements working end-to-end with Supabase.
- Full functionality retained (generation, images, social, notifications).
- Sentry and PostHog both active with clear event schema.
- TestFlight build with basic QA signoff.

## Risks & Mitigations
- **Receipt validation failures**: add clear error handling + retry.
- **Entitlement mismatch**: implement server-side source of truth.
- **Conversion tracking gaps**: define a minimal PostHog event schema early.
- **App Store rejection**: confirm subscription terms and privacy URLs.

## Owner Checklist (Non-Technical)
- Confirm pricing and trial rules.
- Provide final paywall copy.
- Provide privacy policy and terms URLs.
- Approve TestFlight build and distribute to testers.
