# Utilities

| File | What it does | Notes |
| --- | --- | --- |
| [utils/index.ts](../../utils/index.ts) | Barrel export for utilities. | Re-exports analytics, formatting, validation, telemetry helpers. |
| [utils/analytics.ts](../../utils/analytics.ts) | Lightweight analytics tracker for impressions/actions/search. | Uses `logTelemetry`; debounces feed impressions. |
| [utils/formatting.ts](../../utils/formatting.ts) | Provides formatting helpers (fractions, like counts, time). | Tested in `__tests__/formatting.test.ts`. |
| [utils/validation.ts](../../utils/validation.ts) | Sanitises and validates recipes using Zod. | Auto-fills missing fields, logs reason codes, quarantines invalid recipes. |
| [utils/telemetry.ts](../../utils/telemetry.ts) | Console-based telemetry logger. | Placeholder for integrating external analytics (Sentry/Mixpanel). |
| [utils/migration.ts](../../utils/migration.ts) | Handles legacy data migration/cleanup helpers. | Used for syncing local drafts and repairing schema mismatches. |
| [utils/offlineStorage.ts](../../utils/offlineStorage.ts) | AsyncStorage helpers for offline caching. | Supports cookbook drafts and quota state. |
| [utils/__tests__/validation.test.ts](../../utils/__tests__/validation.test.ts) | Tests sanitiser/validator edge cases. | Covers prompt derivation, ingredient normalisation. |
