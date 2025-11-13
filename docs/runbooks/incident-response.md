# Incident Response: API Key Compromise

## Immediate Response (0-15 minutes)

### Step 1: Confirm Compromise

- Check Supabase logs for unusual API activity
- Review provider (Gemini/BFL) dashboards for burst usage or failed rate limits
- If suspicious activity found → **PROCEED TO STEP 2 IMMEDIATELY**

### Step 2: Revoke Compromised Keys

1. **Revoke in provider consoles immediately:**
   - Google Cloud (Gemini): Manage API Keys → Delete/Regenerate
   - Black Forest Labs (BFL): API Keys → Revoke
   - **Set a reminder to generate new keys within 30 minutes**

2. **Disable affected Edge Functions in Supabase:**
   ```bash
   # Remove keys from Edge Function environment
   supabase secrets unset GEMINI_API_KEY BFL_API_KEY
   
   # Deploy functions to use empty keys (will fail gracefully)
   supabase functions deploy ai-generate-text ai-generate-image --no-verify-jwt
   ```

3. **Alert users** (status page / in-app notification):
   > "We've detected unusual activity on our AI services. We've immediately revoked access and are investigating. Recipe and image generation are temporarily disabled. We'll restore service within 1 hour."

### Step 3: Containment (Assess Blast Radius)

1. **Check attack scope:**
   - Query logs: Did attacker only enumerate? Or did they burn through quota/credits?
   - Review timestamps and request patterns
   - Estimate cost impact

2. **Block abusive IPs/JWTs:**
   - Extract attacker IPs from logs
   - Add to WAF block list or upstream firewall if available
   - Revoke any compromised user sessions if JWT tokens were leaked

### Step 4: Purge Client Caches (If Tokens in URLs)

If tokens were embedded in cached URLs (unlikely with Edge Functions):

1. Force app refresh via `expo-updates` or app rebuild
2. Purge any CDN caches
3. Invalidate service worker caches

---

## Recovery (15-60 minutes)

### Step 1: Generate New Keys

1. **Create new keys in provider consoles:**
   - Gemini: Create new API key
   - BFL: Create new API key

2. **Copy keys and add to Supabase secrets:**
   ```bash
   supabase secrets set GEMINI_API_KEY="sk_..."
   supabase secrets set BFL_API_KEY="key_..."
   ```

3. **Deploy Edge Functions with new keys:**
   ```bash
   supabase functions deploy ai-generate-text ai-generate-image --no-verify-jwt
   ```

### Step 2: Verify Service Restoration

1. **Test manually:**
   ```bash
   curl -X POST https://...supabase.co/functions/v1/ai-generate-text \
     -H "Authorization: Bearer $VALID_JWT" \
     -d '{"payload": {"contents": [{"parts": [{"text": "test"}]}]}}'
   ```

2. **Monitor Edge Function logs** for any errors

3. **Test recipe generation** in staging app

### Step 3: Restore Messaging

Update status page:
> "Service has been restored. We've revoked compromised API keys and deployed new ones. Service is fully operational."

---

## Post-Incident (Day 1-7)

### Step 1: Forensics & Root Cause Analysis

1. **Review security logs:**
   - How were keys exposed? (bundled code? git history? leaked env file?)
   - When was exposure first detected?
   - Was exposure preventable?

2. **Timeline:**
   - Key creation → First abuse → Detection → Revocation
   - Document total duration and impact

### Step 2: Preventive Measures

1. **Add to CI/CD:**
   ```bash
   # Scan bundle for secrets
   npm run build
   scripts/audit-bundle.js || exit 1
   
   # Scan git history
   trufflehog git file://. --debug || exit 1
   ```

2. **Code review:**
   - Audit `app.config.ts`, `services/gemini.ts`, `services/flux.ts` for any key references
   - Check git history for accidental commits
   - Remove any secrets from git history if found: `git filter-branch` or `git-filter-repo`

3. **Update runbooks:**
   - Add this incident to postmortem documentation
   - Update key rotation procedures if gap identified

### Step 3: Communication

1. **Inform stakeholders:**
   - Security team
   - Product team
   - Finance (cost impact)
   - Users (if data breach concerned)

2. **Document in security log:**
   - Date/time of incident
   - Root cause
   - Remediation steps
   - Cost impact
   - Preventive measures added

---

## Prevention Checklist

- [ ] All provider keys in Edge Function env only (never in client)
- [ ] No secrets in `app.config.ts`, `services/gemini.ts`, `services/flux.ts`
- [ ] Bundle audit runs in CI: `npm run build && scripts/audit-bundle.js`
- [ ] Secret scanner runs in CI: `trufflehog` or `gitleaks`
- [ ] Key rotation documented and tested quarterly
- [ ] Monitoring alerts set for unusual API usage patterns
- [ ] Team trained on incident response
- [ ] Incident response runbook reviewed at least annually

---

## Escalation

**If cost impact > $500:**
- Notify finance team immediately
- Prepare customer communication
- Consider breach disclosure obligations

**If user data compromised:**
- Consult legal/compliance team
- Prepare privacy notice if required
- Report to relevant regulators

---

## Contact Information

- **On-call security:** (see internal wiki)
- **Google Cloud support:** https://cloud.google.com/support
- **BFL support:** support@blackforestlabs.ai
- **Supabase support:** https://supabase.com/support


