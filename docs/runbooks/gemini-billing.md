# Gemini Billing & Quota Troubleshooting

## Overview
Use this runbook to validate billing migrations, confirm quota usage, and synchronize the mobile app’s local quota cache with Supabase entitlements.

---

## 1. Verify Supabase Schema
1. Run migrations if needed:
   - `014_add_recipe_metadata_fields.sql`
   - `015_add_recipe_caption.sql`
   - `021_create_billing_functions.sql`
2. Reload PostgREST schema cache:
   ```sql
   select pg_notify('pgrst', 'reload schema');
   ```
3. Confirm billing functions exist:
   ```sql
   SELECT proname FROM pg_proc
   WHERE proname IN ('get_user_current_usage','can_user_generate_recipe','can_user_generate_image');
   ```

---

## 2. Inspect Entitlements & Usage
```sql
SELECT * FROM user_entitlements ORDER BY updated_at DESC LIMIT 20;
SELECT * FROM usage_logs ORDER BY created_at DESC LIMIT 20;
```
- Ensure each active user has an entitlement (`tier`, `recipes_quota`, `images_quota`).
- `unlimited_images = true` for tiers that bypass image limits.

---

## 3. Manual Quota Reconciliation
1. From Diagnostics screen:
   - Tap **Recheck Billing** to refresh entitlements and usage.
   - Tap **Sync Local Quota** to reset the on-device Gemini quota cache (calls `syncQuotaFromEntitlements('diagnostics')`).
2. Alternatively, call in code:
   ```ts
   await syncQuotaFromEntitlements('diagnostics');
   await refreshQuota();
   ```

---

## 4. Paid API Key Checklist
1. Confirm `GEMINI_API_KEY` in `.env.local` is from the paid Google Cloud project.
2. In Google Cloud console, verify quota limits (RPM/RPD) exceed free-tier values.
3. If rotating keys:
   - Update `.env.local` and any CI/Secrets store.
   - Restart Expo (`npx expo start --clear`) to propagate config.

---

## 5. Load Testing Procedure
1. Use `scripts/stress-gemini-usage.ts` (if available) to generate 20 text + 10 image requests.
2. Monitor logs for:
   - `billing_quota_check` telemetry.
   - `gemini_request_error` events.
   - `gemini_quota_failure` events (should be near zero for paid tier).
3. After test, query `usage_logs` to confirm counts incremented.

---

## 6. Common Issues
| Symptom | Resolution |
|---------|------------|
| `PGRST202` when calling billing RPCs | Apply migration `021_create_billing_functions.sql` and reload schema cache. |
| App skips images due to quota but user is paid | Verify entitlements row; manually set appropriate tier, then sync quota from diagnostics. |
| Local quota remains disabled after billing says “allowed” | Use “Sync Local Quota” in diagnostics or call `syncQuotaFromEntitlements()` programmatically. |
| 429 errors despite paid key | Verify key is from correct project; check Google Cloud quotas for spikes. |

---

## 7. Support Escalation
- Capture telemetry IDs (`billing_quota_check`, `quota_function_missing`).
- Export latest `user_entitlements` and `usage_logs` rows for the impacted user.
- Share with the monetization owner or platform engineer for deeper investigation.

