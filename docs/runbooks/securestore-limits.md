# SecureStore Payload Limits Runbook

## Overview

This runbook covers the SecureStore 2 KB payload limit on iOS and how to monitor and manage session storage size.

## Background

### Why Does SecureStore Have a Limit?

- iOS Keychain has a 2 KB limit per stored item
- Expo SecureStore uses the iOS Keychain on iOS devices
- Exceeding this limit causes `setItemAsync` to fail silently or throw errors
- Android has a higher limit (~240 KB) but we target the iOS constraint for consistency

### What We Store in SecureStore

We store the user's authentication session in SecureStore:
- Access token (JWT)
- Refresh token
- Token expiration timestamps
- Session metadata

## Monitoring Payload Size

### Via Diagnostics Screen (Recommended)

1. Open the app
2. Navigate to Settings → Diagnostics
3. Check "User Info" card
4. Look for "Session Payload Size" row
5. Color coding:
   - **Green**: < 1.0 KB (healthy)
   - **Orange**: 1.0 - 1.5 KB (warning)
   - **Red**: > 1.5 KB (critical - approaching limit)

### Via Console Logs

Search for telemetry events:

```bash
# Look for payload warnings
grep "securestore_payload_warning" metro.log

# Check session storage events
grep "Auth Store.*Session stored" metro.log
```

Example log:
```
[Auth Store] Session stored: 1.23 KB
[Telemetry] securestore_payload_warning { size_kb: 1.67, trimmed: true }
```

## How Session Trimming Works

The app automatically trims the session before storing to reduce payload size.

### Implementation

File: `stores/authStore.ts` (lines 16-25)

```typescript
const trimSessionForStorage = (session: Session): any => {
  return {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_at: session.expires_at,
    expires_in: session.expires_in,
    token_type: session.token_type,
    // Omit: user object (can be refetched), provider metadata, etc.
  };
};
```

### What Gets Trimmed?

**Kept** (essential for auth):
- `access_token` - JWT for API requests
- `refresh_token` - Token to refresh expired sessions
- `expires_at` - Unix timestamp when token expires
- `expires_in` - Seconds until expiration
- `token_type` - Usually "bearer"

**Removed** (can be refetched):
- `user` object (profile data, metadata)
- Provider metadata (OAuth details)
- Sentry contexts
- App metadata
- Any custom fields added by Supabase

## What to Do If Payload Exceeds Limit

### Option 1: Verify Trimming is Applied

1. Check `stores/authStore.ts` line 109 and 136
2. Ensure `trimSessionForStorage` is called before `SecureStore.setItemAsync`
3. Verify no other code is bypassing the trimming

### Option 2: Further Reduce Token Size

If trimmed session still exceeds 1.5 KB:

1. Check JWT token size in Supabase Dashboard
2. Navigate to Authentication → Settings → JWT Settings
3. Reduce custom claims if any are set
4. Avoid storing large arrays or objects in user metadata

### Option 3: Use Alternative Storage (Advanced)

If session legitimately needs to be larger:

1. Store only refresh token in SecureStore
2. Store access token in AsyncStorage (less secure but larger limit)
3. Implement additional encryption for AsyncStorage

**⚠️ Warning**: This reduces security. Only use if absolutely necessary.

## Prevention Best Practices

### 1. Avoid Large User Metadata

Don't store these in user metadata:
- Large JSON objects
- Arrays with many items
- Base64-encoded images
- Verbose text fields

Instead, store only IDs and fetch details from database.

### 2. Monitor During Development

Add this to your development workflow:
1. Check Diagnostics screen after auth changes
2. Log session size in development mode
3. Test on physical iOS device (not just simulator)

### 3. Set Up Alerts

Add monitoring for `securestore_payload_warning` telemetry events:
```typescript
logTelemetry('securestore_payload_warning', { 
  size_kb: sessionSizeKB, 
  trimmed: true 
});
```

## Troubleshooting

### Session Not Persisting After Login

**Symptoms:**
- User is logged in but loses session on app restart
- No error shown in UI

**Likely Cause:**
Session payload exceeds 2 KB limit

**Solution:**
1. Check Diagnostics screen for payload size
2. If > 1.8 KB, implement additional trimming
3. Check console for silent failures

### "Storage Error" on iOS

**Error:**
```
Error: SecureStore.setItemAsync failed
```

**Solution:**
1. Verify payload is under 2 KB
2. Check iOS Keychain isn't full (rare)
3. Test with `SecureStore.deleteItemAsync('auth-session')` first

### Session Size Keeps Growing

**Cause:**
Supabase may be adding metadata to sessions over time

**Solution:**
1. Audit `trimSessionForStorage` function
2. Add explicit field exclusion for new fields
3. Log full untrimmed session in dev mode to identify bloat

## Testing

### Manual Test

```typescript
// In Diagnostics screen or test file
import * as SecureStore from 'expo-secure-store';

const testPayload = async () => {
  const sessionStr = await SecureStore.getItemAsync('auth-session');
  if (sessionStr) {
    const sizeKB = new Blob([sessionStr]).size / 1024;
    console.log(`Session size: ${sizeKB.toFixed(2)} KB`);
    
    // Test storage
    try {
      await SecureStore.setItemAsync('test-key', sessionStr);
      console.log('✓ Storage test passed');
      await SecureStore.deleteItemAsync('test-key');
    } catch (err) {
      console.error('✗ Storage test failed:', err);
    }
  }
};
```

### Automated Test

Add to CI/CD:
```bash
# Check for payload warnings in test logs
if grep -q "securestore_payload_warning" test.log; then
  echo "WARNING: SecureStore payload size approaching limit"
  exit 1
fi
```

## Related Files

- `stores/authStore.ts` - Session trimming and storage logic (lines 16-25, 109-120, 136-145)
- `app/diagnostics.tsx` - Payload size monitoring UI
- `services/auth.ts` - Authentication service

## Related Runbooks

- [Schema Verification](./schema-verification.md)
- [Environment Verification](./env-verification.md)

## References

- [Expo SecureStore Documentation](https://docs.expo.dev/versions/latest/sdk/securestore/)
- [iOS Keychain Item Size Limits](https://developer.apple.com/documentation/security/keychain_services/keychain_items)
- [Supabase Session Management](https://supabase.com/docs/guides/auth/sessions)

