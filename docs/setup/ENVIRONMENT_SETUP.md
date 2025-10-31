# Environment Setup Guide

This guide explains how to configure the Forked application for development, testing, and production.

## Quick Start

1. **Copy the example environment file:**
   ```bash
   cp .env.example .env.local
   ```

2. **Fill in the required values** (see sections below)

3. **Verify your setup:**
   - App should start without "Missing environment variables" errors
   - Recipe generation should work with Gemini API
   - Image generation should work with BFL API (optional)

## Required Environment Variables

These must be configured for the app to function properly.

### Supabase Configuration

| Variable | Description | Where to Get |
|----------|-------------|--------------|
| `EXPO_PUBLIC_SUPABASE_URL` | Your Supabase project URL | Supabase Dashboard > Settings > API > Project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Anonymous API key (safe for frontend) | Supabase Dashboard > Settings > API > Project API Keys > anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key (KEEP PRIVATE) | Supabase Dashboard > Settings > API > Project API Keys > service_role |

**⚠️ Security Note:** The `SUPABASE_SERVICE_ROLE_KEY` should NEVER be committed to version control. Use it only in:
- Local development (in `.env.local`)
- Backend scripts (in `/scripts`)
- CI/CD pipelines via secure secrets management
- Supabase Edge Functions (via Supabase dashboard variables)

### AI Services

| Variable | Description | Where to Get |
|----------|-------------|--------------|
| `GEMINI_API_KEY` | Google Gemini API key for recipe generation | [Google AI Studio](https://aistudio.google.com/app/apikey) |
| `BFL_API_KEY` | Black Forest Labs API key for image generation | [BFL Dashboard](https://www.bfl.ai/) |

## Optional Environment Variables

These have sensible defaults but can be customized.

### AI Model Selection

Control which specific models are used for recipe and image generation:

```bash
# Text generation models (defaults are performance-optimized)
EXPO_PUBLIC_GEMINI_TEXT_MODEL=gemini-2.0-flash-lite
EXPO_PUBLIC_GEMINI_TEXT_FALLBACK_1=gemini-2.5-flash-lite
EXPO_PUBLIC_GEMINI_TEXT_FALLBACK_2=gemini-2.0-flash

# Image analysis models
EXPO_PUBLIC_GEMINI_IMAGE_MODEL=gemini-2.5-flash-image-preview
EXPO_PUBLIC_GEMINI_IMAGE_FALLBACK=gemini-2.0-flash-exp-image-generation
```

### OAuth Configuration

Only required if implementing Google/Apple OAuth sign-in:

```bash
# Google OAuth (optional)
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=your-ios-client-id
EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=your-android-client-id
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=your-web-client-id

# Apple OAuth (optional)
EXPO_PUBLIC_APPLE_SERVICES_ID=com.forked.app.auth
```

### Bot Script Configuration

Required only when running automated bot scripts:

```bash
# User ID for the bot account
# Get this UUID from your Supabase auth.users table
BOT_USER_ID=your-bot-user-uuid
```

### Error Monitoring

Optional Sentry integration:

```bash
# Leave empty to disable error monitoring
EXPO_PUBLIC_SENTRY_DSN=https://your-sentry-dsn@sentry.io/12345
```

## Setup for Different Scenarios

### Local Development

1. Create `.env.local` from `.env.example`
2. Add your Supabase credentials
3. Add Gemini and BFL API keys
4. Run: `npm start` or `expo start`

### Bot Scripts

To run scripts in `/scripts` (e.g., `bot-recipe-generator.ts`):

1. Ensure all variables in `.env.local` are set
2. Pay special attention to `SUPABASE_SERVICE_ROLE_KEY` (required for database access)
3. Ensure `BOT_USER_ID` exists and has permissions
4. Run: `npm run bot` or `ts-node scripts/bot-recipe-generator.ts`

### Supabase Edge Functions

Environment variables for Edge Functions must be set in the Supabase dashboard:

1. Go to Supabase Dashboard > Project Settings > Edge Functions
2. Set the following variables:
   - `SUPABASE_URL` - Your project URL
   - `SUPABASE_SERVICE_ROLE_KEY` - Service role key
   - `GEMINI_API_KEY` - Gemini API key
   - `BFL_API_KEY` - BFL API key (optional)
   - `BOT_USER_ID` - Bot user ID

### Production Deployment

For Expo EAS builds:

1. Use [Expo Secrets](https://docs.expo.dev/build/variables/) to securely store environment variables
2. Configure in `eas.json`:
   ```json
   {
     "build": {
       "production": {
         "env": {
           "EXPO_PUBLIC_SUPABASE_URL": "@SUPABASE_URL",
           "EXPO_PUBLIC_SUPABASE_ANON_KEY": "@SUPABASE_ANON_KEY"
         }
       }
     }
   }
   ```
3. Set secrets via: `eas secret create`

## Troubleshooting

### "Missing required environment variables"

This error means your Supabase credentials are not set. Check:
1. `.env.local` file exists
2. `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` are populated
3. Run `expo prebuild && expo run:ios` (or `:android`)

### Bot script fails with "service role key not configured"

The script needs `SUPABASE_SERVICE_ROLE_KEY` for database write access:
1. Verify it's in `.env.local` (NOT committed to git)
2. Check the key is valid (copy from Supabase dashboard again)
3. Verify the bot user exists in your database

### Recipe generation fails

If recipes fail to generate:
1. Verify `GEMINI_API_KEY` is set and valid
2. Check that you have API quota available on Google Cloud
3. Review logs: `[RecipeGeneration]` lines in console
4. Ensure the model specified in `EXPO_PUBLIC_GEMINI_TEXT_MODEL` is available

### Image generation fails or returns null

If images don't generate:
1. `BFL_API_KEY` may not be set (set it to enable images)
2. Check your Black Forest Labs quota/credits
3. Verify the API key is correct
4. Review logs: `[Flux]` lines in console

## Rotating API Keys

When rotating API keys (security best practice):

1. **Gemini API Key:**
   - Generate new key at [Google AI Studio](https://aistudio.google.com/app/apikey)
   - Update `.env.local`
   - Deploy changes

2. **BFL API Key:**
   - Regenerate at [BFL Dashboard](https://www.bfl.ai/)
   - Update `.env.local`
   - Deploy changes

3. **Supabase Keys:**
   - Generate in Supabase Dashboard > Settings > API > Project API Keys
   - Update `.env.local`
   - For production, update Expo Secrets: `eas secret update`

## File Structure

```
.env.example          ← Example values (commit this)
.env.local            ← Your actual values (DON'T commit)
.env                  ← Ignored by git
.env.production       ← Ignored by git
```

See `.gitignore` for the ignore rules.

## Security Best Practices

1. ✅ **DO:**
   - Keep `.env.local` in `.gitignore`
   - Use different API keys for dev/staging/prod
   - Rotate keys regularly
   - Use Expo Secrets for production builds

2. ❌ **DON'T:**
   - Commit `.env.local` or actual keys
   - Share API keys via email or chat
   - Use the same key for multiple environments
   - Log or expose keys in console output

## See Also

- [Expo Documentation](https://docs.expo.dev/)
- [Supabase Setup Guide](https://supabase.com/docs/guides/getting-started)
- [Google Gemini API](https://ai.google.dev/)
- [Black Forest Labs API](https://www.bfl.ai/)
- [Expo Secrets](https://docs.expo.dev/build/variables/)
