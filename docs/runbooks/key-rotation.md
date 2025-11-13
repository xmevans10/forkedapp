# API Key Rotation Runbook

## Overview

This runbook describes the process for rotating provider API keys (Gemini, BFL) with **zero client downtime**. Keys are stored server-side in Edge Function environments, so rotations require no app updates.

## Phased Rotation Strategy

### Phase 0: Preparation (Before Incident/On Schedule)

1. Verify Edge Functions are deployed and handling all AI calls
2. Ensure no provider keys exist in client code (`app.config.ts`, `services/gemini.ts`, `services/flux.ts`)
3. Run bundle audit: `npm run build && scripts/audit-bundle.js` to confirm
4. Document current key versions and creation dates

### Phase 1: Dual Keys (Setup New Key)

1. In Supabase → Settings → Edge Functions → Secrets:
   - Add `GEMINI_API_KEY_NEXT` with the new Gemini key
   - Add `BFL_API_KEY_NEXT` with the new BFL key
   - Keep original keys active

2. Update Edge Functions to read from new keys:
   - `supabase/functions/ai-generate-text/index.ts`:
     ```typescript
     const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY_NEXT") || Deno.env.get("GEMINI_API_KEY")!;
     ```
   - `supabase/functions/ai-generate-image/index.ts`:
     ```typescript
     const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY_NEXT") || Deno.env.get("GEMINI_API_KEY")!;
     const BFL_API_KEY = Deno.env.get("BFL_API_KEY_NEXT") || Deno.env.get("BFL_API_KEY")!;
     ```

3. Deploy functions: `supabase functions deploy ai-generate-text ai-generate-image --no-verify-jwt`

### Phase 2: Cutover (Activate New Keys)

1. **In provider consoles:**
   - Verify new keys are working (check API usage logs)
   - Revoke old keys immediately

2. **In Supabase → Edge Function Secrets:**
   - Remove `GEMINI_API_KEY` and `BFL_API_KEY` (old)
   - Rename `GEMINI_API_KEY_NEXT` → `GEMINI_API_KEY`
   - Rename `BFL_API_KEY_NEXT` → `BFL_API_KEY`

3. **Update Edge Functions** to remove fallback logic:
   ```typescript
   const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY")!;
   const BFL_API_KEY = Deno.env.get("BFL_API_KEY")!;
   ```

4. Deploy functions again

### Phase 3: Verification (48 Hours)

1. Monitor Edge Function logs for errors
   - Check Supabase Dashboard → Edge Functions → Logs
   - Look for 502/503 errors indicating provider issues

2. Monitor user reports
   - Recipe generation should work normally
   - Image generation should work normally

3. If issues occur, **immediately revert** to Phase 1 (activate old keys as fallback)

### Rollback Procedure

If generation fails after rotation:

1. Re-add old keys as `GEMINI_API_KEY_NEXT_BACKUP` and `BFL_API_KEY_NEXT_BACKUP`
2. Update Edge Functions to use backup keys
3. Deploy and monitor
4. Once stable, coordinate with providers to understand issue
5. Only retire old keys after 7-day verification period

## Timeline

- **Phase 0:** 1 day (preparation)
- **Phase 1:** 1 day (deploy with dual keys)
- **Phase 2:** 1 hour (activate new keys)
- **Phase 3:** 2 days (monitoring + verification)

**Total:** ~4 days for a full key rotation with safety margins.

## Checklist

- [ ] Verify all AI calls use Edge Functions (no client-side calls)
- [ ] Run `npm run build && scripts/audit-bundle.js` (no secrets in bundle)
- [ ] Add new keys to Supabase secrets
- [ ] Deploy Edge Functions with fallback logic
- [ ] Test with new keys (manual: call Edge Function with test user)
- [ ] Revoke old keys in provider consoles
- [ ] Remove old keys from Supabase
- [ ] Deploy final Edge Function version
- [ ] Monitor logs for 48 hours
- [ ] Document in security log with rotation date and provider confirmations


