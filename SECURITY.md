# 🔒 Security Guidelines

## Environment Variables & API Keys

### 🚨 Security Reminders
1. **Never print these values in logs** - API keys should never appear in console output or telemetry
2. **Never share your .env file** - Keep .env.local private and never send it to anyone
3. **Never commit credential files** - Only commit .env.example, never .env.local or similar
4. **Revoke and rotate keys if accidentally exposed** - Immediately rotate compromised keys

### Required Environment Variables

All environment variables are documented in `.env.example`. Copy it to `.env.local` and fill in your values:

```bash
cp .env.example .env.local
```

#### Supabase (Required)
- `EXPO_PUBLIC_SUPABASE_URL` - Your Supabase project URL
- `EXPO_PUBLIC_SUPABASE_ANON_KEY` - Anonymous key (public, but still keep secure)

#### AI Services (Required)
- `GEMINI_API_KEY` - Google Gemini for recipe text generation
- `BFL_API_KEY` - Black Forest Labs Flux for image generation

#### Error Monitoring (Optional)
- `SENTRY_DSN` - Sentry error tracking (recommended for production)

### Variable Naming Conventions

- **`EXPO_PUBLIC_*`** - Embedded in app bundle at build time, accessible client-side
- **No prefix** - Build-time only, accessed via `app.config.ts`, never in bundle

### Security Practices in Codebase

#### ✅ Good Practices Already Implemented

1. **Gitignore Protection**
   - All `.env*.local` files are gitignored
   - `.env`, `.env.development`, `.env.production` also ignored
   - Only `.env.example` should be committed

2. **Key Masking in Diagnostics**
   - `diagnostics.tsx` masks keys when displaying (e.g., `AIza...xyz4`)
   - Never exposes full keys in UI

3. **No Direct Logging**
   - API keys never logged to console
   - Only request metadata (IDs, status, timing) is logged
   - Headers with keys never printed

4. **Secure Headers**
   - Keys only used in HTTP headers
   - Never included in URLs or query params

#### 🛡️ Service-Specific Security

**Gemini (`services/gemini.ts`)**
- Key accessed once at initialization
- Never logged or exposed in error messages
- Uses secure HTTPS-only endpoints

**Flux BFL (`services/flux.ts`)**
- Key used in `x-key` header only
- Polling URLs don't contain the key
- Logs show request IDs, not credentials

**Supabase (`services/supabase.ts`)**
- Anon key is public by design (safe to expose in client)
- Service role key never used in client code
- Relies on Row Level Security (RLS) for data protection

### Key Rotation Procedure

If a key is accidentally exposed:

1. **Immediately revoke the exposed key** in the provider dashboard
2. **Generate a new key** with the same permissions
3. **Update `.env.local`** with the new key
4. **Rebuild the app** (`npx expo start --clear`)
5. **Document the incident** (when, what was exposed, actions taken)

### Development vs Production

- **Use separate keys** for development and production environments
- **Limit key permissions** to only what's needed
- **Enable usage alerts** in provider dashboards (quotas, spending limits)
- **Rotate production keys regularly** (quarterly recommended)

### Incident Response

If you suspect a key has been compromised:

1. **Don't panic** - Most keys can be rotated instantly
2. **Check provider dashboards** for unusual activity
3. **Revoke the key immediately** 
4. **Generate and deploy new key**
5. **Review recent commits/logs** to identify exposure source
6. **Update security practices** to prevent recurrence

## Additional Security Measures

### Supabase Row Level Security (RLS)

All database tables use RLS policies to ensure users can only access their own data:

- Users can only read/write their own recipes
- Social features respect privacy settings
- Admin operations require service role

### Input Validation

- All user input is validated with Zod schemas (`utils/validation.ts`)
- SQL injection prevented via Supabase client's parameterized queries
- No raw SQL strings constructed from user input

### Authentication

- Email/password auth with secure hashing (handled by Supabase)
- Social OAuth via Apple/Google (tokens never stored locally)
- Session tokens encrypted in secure storage

## Reporting Security Issues

If you discover a security vulnerability, please:

1. **Do not open a public issue**
2. **Email the maintainer directly** with details
3. **Allow time for remediation** before public disclosure

## Resources

- [Expo Security Best Practices](https://docs.expo.dev/guides/security/)
- [Supabase Security Guide](https://supabase.com/docs/guides/platform/security)
- [OWASP Mobile Security](https://owasp.org/www-project-mobile-security/)

