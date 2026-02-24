# Edge Function Security Review

## Functions Without JWT Verification (`verify_jwt: false`)

### 1. `recipe-share` ✅ SAFE
- **Purpose**: Serves HTML pages with Open Graph meta tags for recipe sharing
- **Security**: Uses service role key internally, only reads public recipes
- **Access**: Public (intended for social media link previews)
- **Risk**: Low - only reads public data, no mutations
- **Recommendation**: ✅ No changes needed - public access is intentional

### 2. `create-portal` ⚠️ NEEDS REVIEW
- **Purpose**: Creates Stripe customer portal session
- **Security**: Unknown - file not found in codebase
- **Access**: Public (no JWT verification)
- **Risk**: Medium - could allow unauthorized portal access
- **Recommendation**: ⚠️ Review implementation - should require authenticated user

### 3. `send-push-notification` ✅ SAFE (with caveat)
- **Purpose**: Sends push notifications to user's devices
- **Security**: Enforces auth via `supabaseClient.auth.getUser()` check
- **Access**: Requires authenticated user, enforces self-only (`user.id === userId`)
- **Risk**: Low - function itself enforces auth even though `verify_jwt: false`
- **Recommendation**: ✅ Consider enabling `verify_jwt: true` for consistency, but current implementation is secure

## Summary

- `recipe-share`: ✅ Safe for public access
- `create-portal`: ⚠️ Needs review (file not found)
- `send-push-notification`: ✅ Safe (enforces auth internally)

## Action Items

1. ✅ `recipe-share` - No changes needed
2. ⚠️ `create-portal` - Locate file and review security
3. ✅ `send-push-notification` - Consider enabling `verify_jwt: true` for consistency
