<!-- 764c32a9-542f-4328-a8c1-ad4e76cc93af 933dfe58-83c7-443b-ba55-0656e8f699f5 -->
# Strip Sensitive Console Logs in app/_layout.tsx

## Status: ✅ COMPLETED

All console.log/warn/error statements in `app/_layout.tsx` have been replaced with the production-safe logger utility.

## Changes Made

1. **Import added** (line 22):
   - `import { log, logSafeUserId } from '@lib/logger';`

2. **Push notification init** (line 29):
   - Replaced `console.error` with `log.error('push_init_failed', { error })`

3. **Migration diagnostics** (lines 83-86):
   - Replaced `console.error` with `log.error()` using `logSafeUserId()` for user IDs

4. **Subscription sync** (lines 137-140):
   - Replaced `console.error` with `log.error()` using `logSafeUserId()` for user IDs

5. **Biometric authentication** (lines 154-157, 169-172):
   - Replaced `console.warn` and `console.error` with `log.warn()` and `log.error()` using `logSafeUserId()`

6. **Navigation/debug logs** (lines 185-266):
   - Replaced all `console.log` statements with `log.debug()` calls
   - Navigation check log (lines 213-226) uses `logSafeUserId()` for userId field
   - All navigation redirect logs converted to structured `log.debug()` format
   - Global search params log uses structured fields

7. **Superwall warning** (line 280):
   - Replaced `console.warn` with `log.warn()`

## Verification
- ✅ No remaining `console.log/warn/error` statements found in `app/_layout.tsx`
- ✅ All user IDs are hashed via `logSafeUserId()` before logging
- ✅ All logs use structured format for automatic sanitization
- ✅ Production builds will disable verbose logs (only `log.error()` remains active)
- ✅ ESLint confirms no console statement violations

## Result
Navigation/auth logs no longer expose sensitive data (user IDs, route segments) in production. All logs are sanitized and disabled in production builds except for error-level logs.

