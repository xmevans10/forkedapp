# Email 2FA Reauthentication Implementation

## Overview

This implementation adds email-based two-factor authentication (2FA) for sensitive actions like password changes and account deletion. The system uses Supabase Auth's built-in reauthentication flow, which sends a 6-digit OTP code to the user's email.

## Implementation Date

Deployed: January 14, 2026

## Enforcement Policy

- **New Users** (created on or after January 14, 2026): **Required** to verify via email OTP
- **Existing Users** (created before January 14, 2026): **Encouraged** but not required

## Architecture

### Flow Diagram

```
User initiates sensitive action (password change/account deletion)
    ↓
System shows 2FA verification modal
    ↓
Supabase sends 6-digit OTP to user's email
    ↓
User enters OTP code
    ↓
System verifies OTP with Supabase
    ↓
If valid: Proceed with sensitive action
If invalid: Show error, allow retry
```

### Key Components

1. **Auth Service Functions** (`services/auth.ts`)
   - `requestReauthentication()` - Triggers email OTP via `supabase.auth.reauthenticate()`
   - `verifyReauthentication(token)` - Verifies the OTP code

2. **Reusable Modal** (`components/auth/ReauthenticationModal.tsx`)
   - Displays masked email address
   - 6-digit OTP input with validation
   - Resend code functionality with 60-second cooldown
   - Error handling and loading states

3. **Enforcement Utilities** (`utils/reauthentication.ts`)
   - `requiresReauthentication(user)` - Checks if user must complete 2FA
   - `shouldEncourageReauthentication(user)` - Checks if user should be encouraged
   - `getReauthenticationMessage(user)` - Returns contextual message

4. **Integration Points**
   - **Password Change** (`app/settings/security.tsx`) - Requires 2FA before updating password
   - **Account Deletion** (`app/settings/account.tsx`) - Requires 2FA before deleting account

## Technical Details

### Supabase API Usage

**Request Reauthentication:**
```typescript
const { error } = await supabase.auth.reauthenticate();
```

**Verify OTP:**
```typescript
const { data: { user }, error } = await supabase.auth.verifyOtp({
  type: 'email',
  token: '123456',
});
```

### Security Features

- **OTP Expiration**: Codes expire after 60 seconds (Supabase default)
- **Rate Limiting**: Supabase enforces rate limits on OTP requests
- **Single Use**: Each OTP can only be used once
- **Masked Email**: Only shows first 2 characters of email local part

### User Experience

1. User clicks "Update Password" or "Delete Account"
2. Modal appears explaining 2FA requirement
3. Email with 6-digit code is automatically sent
4. User enters code from email
5. System verifies and proceeds with action

## Configuration Required

### Supabase Dashboard Setup

1. Navigate to **Authentication > Email Templates**
2. Ensure **Reauthentication** template is enabled
3. Template should include `{{ .Token }}` variable to send the OTP code

Example template:
```html
<h2>Verify Your Identity</h2>
<p>Please enter this verification code in the app:</p>
<h1 style="font-size: 32px; letter-spacing: 8px;">{{ .Token }}</h1>
<p>This code will expire in 5 minutes.</p>
<p>If you didn't request this, please ignore this email.</p>
```

## Testing Checklist

### Password Change Flow
- [ ] Click "Update Password" in Security settings
- [ ] Verify 2FA modal appears
- [ ] Check email for OTP code
- [ ] Enter correct code - should update password
- [ ] Enter incorrect code - should show error
- [ ] Test resend code functionality
- [ ] Verify 60-second cooldown works

### Account Deletion Flow
- [ ] Click "Delete Account" in Account settings
- [ ] Type "delete" to confirm
- [ ] Verify 2FA modal appears
- [ ] Check email for OTP code
- [ ] Enter correct code - should delete account
- [ ] Test cancellation at various stages

### New User Enforcement
- [ ] Create new user account (after Jan 14, 2026)
- [ ] Verify message says "must verify" (required)
- [ ] Test with existing user (before Jan 14, 2026)
- [ ] Verify message says "recommend" (optional)

### Edge Cases
- [ ] Test with no internet connection
- [ ] Test with invalid email in session
- [ ] Test rapid multiple OTP requests
- [ ] Test expired OTP codes
- [ ] Test modal dismissal and state cleanup

## Files Modified

### New Files
- `components/auth/ReauthenticationModal.tsx` - 2FA verification modal component
- `utils/reauthentication.ts` - Enforcement logic utilities
- `docs/2FA_IMPLEMENTATION.md` - This documentation

### Modified Files
- `services/auth.ts` - Added reauthentication functions
- `components/auth/index.ts` - Exported ReauthenticationModal
- `app/settings/security.tsx` - Integrated 2FA for password changes
- `app/settings/account.tsx` - Integrated 2FA for account deletion

## Security Considerations

### Strengths
- Uses Supabase's battle-tested auth infrastructure
- OTP codes are time-limited and single-use
- Email masking prevents information leakage
- Rate limiting prevents brute force attacks

### Limitations
- Email-based 2FA is vulnerable to email account compromise
- Not as secure as TOTP authenticator apps
- Requires working email delivery

### Future Enhancements
- Add TOTP authenticator app support for higher security
- Add SMS-based 2FA as alternative
- Implement backup codes for account recovery
- Add "Remember this device" option

## Troubleshooting

### OTP Not Received
1. Check spam/junk folder
2. Verify email template is configured in Supabase Dashboard
3. Check Supabase logs for email delivery errors
4. Ensure email provider is not blocking Supabase emails

### "Invalid Code" Error
1. Verify code hasn't expired (60 seconds)
2. Check for typos in code entry
3. Ensure user is entering most recent code
4. Try resending a new code

### Modal Not Appearing
1. Check that user is authenticated
2. Verify session has valid email
3. Check console for JavaScript errors
4. Ensure ReauthenticationModal is properly exported

## Monitoring & Analytics

The implementation includes telemetry events:
- `account_delete_requested` - When user initiates deletion
- `account_delete_completed` - When deletion succeeds

Consider adding:
- `reauth_requested` - When 2FA modal is shown
- `reauth_success` - When OTP verification succeeds
- `reauth_failed` - When OTP verification fails
- `reauth_cancelled` - When user cancels 2FA flow

## Support

For issues or questions:
- Email: support@forked.app
- Check Supabase Auth logs in Dashboard
- Review this documentation
