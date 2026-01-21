# OAuth Consent Screen Configuration

## Overview

The Google OAuth consent screen displays "sign in to Forked" when users authenticate. This text is controlled by the Google Cloud Console OAuth consent screen configuration, not by Supabase or application code.

## Current Configuration

- **Project Reference**: `xfredxwoohlabzvopfkw`
- **Desired App Name**: "Forked"
- **Current Display**: "Sign in to xfredxwoohlabzvopfkw.supabase.co" (needs to be updated)

## How to Update the Consent Screen Text

The OAuth consent screen text is controlled by Google Cloud Console settings. Since Supabase manages the Google OAuth client, you need to:

### Option 1: Update via Google Cloud Console (Recommended)

1. **Find the Google OAuth Client ID**
   - Go to [Supabase Dashboard](https://supabase.com/dashboard)
   - Navigate to your project: `xfredxwoohlabzvopfkw`
   - Go to **Authentication** > **Providers** > **Google**
   - Copy the **Client ID** (this is your Google OAuth client ID)

2. **Update Google Cloud Console**
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Select the project that contains the OAuth client ID from step 1
   - Navigate to **APIs & Services** > **OAuth consent screen**
   - Update the **Application name** field to: `Forked`
   - Update the **User support email** if needed
   - Add **Authorized domains** if required:
     - `supabase.co` (for Supabase callback)
     - Your app's domain if applicable
   - Click **Save and Continue**
   - Complete any additional verification steps if prompted

3. **Verify the Changes**
   - Changes may take a few minutes to propagate
   - Test the Google OAuth flow in your app
   - The consent screen should now show "sign in to Forked"

### Option 2: Use Supabase Management API (Advanced)

If you have a Supabase Management API access token, you can update the OAuth provider configuration programmatically:

```bash
# Get your access token from https://supabase.com/dashboard/account/tokens
export SUPABASE_ACCESS_TOKEN="your-access-token"
export PROJECT_REF="xfredxwoohlabzvopfkw"

# Note: This updates Supabase settings, but the Google Cloud Console
# OAuth consent screen still needs to be updated separately
curl -X PATCH "https://api.supabase.com/v1/projects/$PROJECT_REF/config/auth" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "external_google_enabled": true,
    "external_google_client_id": "your-google-client-id",
    "external_google_secret": "your-google-client-secret"
  }'
```

**Important**: The Management API can update the OAuth client credentials, but the consent screen text is still controlled by Google Cloud Console.

## Troubleshooting

### Consent Screen Still Shows Old Text

- **Clear browser cache**: The consent screen may be cached
- **Wait for propagation**: Changes can take 5-10 minutes to propagate
- **Check Google Cloud Console**: Verify the Application name is saved correctly
- **Test in incognito mode**: This bypasses browser cache

### Cannot Find OAuth Client in Google Cloud Console

- The OAuth client may be in a different Google Cloud project
- Check all projects associated with your Google account
- The client ID from Supabase Dashboard should match the one in Google Cloud Console

### Verification Required

Google may require OAuth app verification if:
- The app requests sensitive scopes
- The app is used by many users
- The app is in production

Follow Google's [OAuth verification process](https://support.google.com/cloud/answer/9110914) if prompted.

## Related Files

- `services/auth.ts` - OAuth implementation and configuration comments
- `app.config.ts` - App name configuration (`forked`)
- `constants/config.ts` - App name constant (`APP_NAME = 'forked'`)

## Notes

- The consent screen text is managed by Google, not Supabase
- Changes require manual configuration in Google Cloud Console
- The app name in code (`forked`) should match the Google OAuth consent screen name (`Forked`) for consistency
