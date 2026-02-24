# TestFlight Pipeline (EAS)

## One-command build + submit
Option A (single command):
```
eas build -p ios --profile production --auto-submit
```

Option B (two commands):
```
eas build -p ios --profile production
eas submit -p ios --profile production
```

## Build number strategy
- Ensure build number increments every upload.
- `eas.json` should have `build.production.autoIncrement: true`.
- If App Store Connect record is not created yet, create it first with the bundle id `com.forkedapp.app`.

## Preflight checklist
- Bundle ID matches App Store Connect record: `com.forkedapp.app`.
- Apple Sign-In configured and tested (no auth regressions).
- Privacy strings present for all required permissions.
- App boots crash-free on a clean install.
- No paywall shown on first launch for TestFlight reviewers.
- No secrets or API keys in client bundle.
- Sentry DSN and error tracking active for build.
