# Codebase Cleanup Audit & Execution Plan
**Date**: October 20, 2025  
**Status**: 🔍 **AWAITING APPROVAL**

---

## Executive Summary

This document provides a comprehensive audit of cleanup candidates across the codebase. Each item is categorized by **safety level** and includes verification steps to ensure we don't delete anything currently in use.

---

## 1. Temporary Documentation Files (`/temp`)

### Current State
```
/temp/
  - FLUX_IMPLEMENTATION_SUMMARY.md
  - FLUX_MIGRATION_STATUS.2025-10-20.md
```

### Analysis
| File | Status | Action | Risk |
|------|--------|--------|------|
| `FLUX_IMPLEMENTATION_SUMMARY.md` | ✅ Flux migration complete (deployed 2025-10-20) | **Archive to docs/** | 🟢 LOW |
| `FLUX_MIGRATION_STATUS.2025-10-20.md` | ✅ Same info, dated status report | **Archive to docs/** | 🟢 LOW |

### Recommendation
- **Create**: `docs/implementation-history/flux-migration-2025-10-20.md` (merged summary)
- **Delete**: Both temp files after archiving
- **Verify**: No references in TECHNICAL_PLAN.md or runbooks

---

## 2. Legacy Code Directory (`/legacy`)

### Current State
```
/legacy/
  - index.ts         (export guard with warning)
  - infographicPromptBuilder.ts
  - README.md        (deprecation notice)
```

### Analysis
- ✅ **CI Protection Active**: `npm run check:imports` enforces zero imports
- ✅ **Verification Complete**: `grep` confirms no imports from `legacy/` in codebase
- ✅ **Replacement Exists**: Logic moved to `services/recipeGeneration.ts`

### Recommendation
**🟡 MEDIUM RISK - Verify First, Then Delete**

**Pre-deletion checks:**
1. Confirm `services/recipeGeneration.ts` contains all needed logic
2. Run `npm run check:imports` (should pass)
3. Run `pnpm lint` and `npx tsc --noEmit`
4. Manual verification: No active PRs reference old code

**If all checks pass:**
- **Delete entire `/legacy` directory**
- **Update**: Remove legacy references from `IMPLEMENTATION_SUMMARY.md` if present

---

## 3. Root-Level Test Scripts

### Current State
```
/
  - test-apis.js             (107 lines, manual API test)
  - test-app-functionality.js
  - test-recipe-pipeline.js
```

### Analysis
| File | Purpose | Used In CI? | Active References |
|------|---------|-------------|-------------------|
| `test-apis.js` | Manual OpenAI/Gemini API test | ❌ No | 🔍 Check if dev team uses |
| `test-app-functionality.js` | Unknown | ❌ No | 🔍 Need to verify |
| `test-recipe-pipeline.js` | Recipe flow test | ❌ No | 🔍 References Gemini infographic |

### Recommendation
**🔴 HIGH RISK - DO NOT DELETE YET**

**Required investigation:**
1. **Read each file** to understand purpose
2. **Ask team**: Are these used for manual testing/debugging?
3. **Check git history**: When were they last modified/used?

**Options:**
- **If unused**: Delete
- **If occasionally useful**: Move to `/scripts` and document in README
- **If critical**: Keep but add documentation

**Action**: Present findings to user before any deletions

---

## 4. Legacy Gemini Image Generation Code

### Current State in `services/recipeGeneration.ts`

**Legacy Function (lines 611-810):**
```typescript
/**
 * @deprecated Use generateRecipeImageWithFlux instead
 * Legacy Gemini image generation - kept for reference only
 */
export async function generateRecipeInfographic(...)
```

### Analysis
- ✅ **Marked as deprecated** with clear JSDoc
- ✅ **Flux is active replacement** (deployed 2025-10-20, working in production)
- ❌ **Still imported** in `stores/recipeStore.ts` (line 6) but **NEVER CALLED**
- ✅ **Tests still reference** Gemini models but only for configuration validation

### Recommendation
**🟡 MEDIUM RISK - Phased Removal**

**Phase 1** (Safe - do this first):
1. Remove unused import from `stores/recipeStore.ts`
2. Run `pnpm lint` and `npx tsc --noEmit` to verify

**Phase 2** (After Phase 1 passes):
1. Keep `generateRecipeInfographic()` function **commented out** for 1-2 weeks
2. Add note: "Remove after 2025-11-03 if no rollback needed"
3. Monitor Flux stability in production

**Phase 3** (After monitoring period):
1. Delete entire function
2. Keep Gemini models exports in `services/gemini.ts` (still used for text generation)
3. Remove `generateImageConfig()` and `configToImagePrompt()` helper functions

**DO NOT DELETE:**
- `services/gemini.ts` (still used for text generation)
- Image model config in `constants/config.ts` (needed for tests)
- Tests in `services/__tests__/configModels.test.ts` (validate env setup)

---

## 5. Scripts Directory (`/scripts`)

### Current State
```
/scripts/
  - bot-recipe-generator.ts     ✅ Used (package.json: "bot:post")
  - check-forbidden-imports.ts  ✅ Used (package.json: "check:imports")
  - cleanup-recipes.ts          🔍 Unknown usage
  - console-test.js             🔍 Unknown usage
  - run-migration-qa.ts         🔍 Unknown usage
  - test-migration.ts           🔍 Unknown usage
  - tsconfig.json               ✅ Required for ts-node
```

### Recommendation
**🟡 MEDIUM RISK - Audit Each Script**

**Keep (actively used):**
- `bot-recipe-generator.ts`
- `check-forbidden-imports.ts`
- `tsconfig.json`

**Investigate before deleting:**
1. Read purpose of each script
2. Check git log for recent usage
3. Ask if scripts are used manually for dev/debug
4. If unused, move to archive or delete

---

## 6. Documentation Consolidation

### Plans Directory (`docs/plans/`)
```
✅ All 8 files appear active (referenced in TECHNICAL_PLAN.md section 6.1)
```

**Action**: None needed - well organized

### Runbooks Directory (`docs/runbooks/`)
```
✅ All 6 files appear active
```

**Action**: None needed - well organized

### Root-Level Docs
```
- DEVELOPMENT_HANDOFF.md           🔍 Check if superseded by TECHNICAL_PLAN.md
- IMPLEMENTATION_COMPLETE.md       🔍 Archive?
- IMPLEMENTATION_SUMMARY.md        ✅ Keep (referenced)
- MONETIZATION_IMPLEMENTATION_COMPLETE.md  🔍 Archive?
- SENTRY_SETUP.md                  ✅ Keep
- SUPABASE_SETUP_INSTRUCTIONS.md   ✅ Keep
```

### Recommendation
**🟢 LOW RISK - Archive Old Implementation Docs**

Create `docs/implementation-history/` and move:
- `IMPLEMENTATION_COMPLETE.md`
- `MONETIZATION_IMPLEMENTATION_COMPLETE.md`

These are completion reports, not active references.

---

## 7. Environment & Config Verification

### Required Action: Verify `.env.example`

Current keys required (from analysis):
```bash
# OpenAI
OPENAI_API_KEY=

# Gemini (Text + Image models)
GEMINI_API_KEY=
EXPO_PUBLIC_GEMINI_IMAGE_MODEL=        # Optional override
EXPO_PUBLIC_GEMINI_IMAGE_FALLBACK=     # Optional override

# Flux (Black Forest Labs)
BFL_API_KEY=

# Supabase
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Stripe
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=

# Sentry
EXPO_PUBLIC_SENTRY_DSN=
```

**Action**: 
1. Read current `.env.example`
2. Verify all keys listed above are present
3. Remove any obsolete keys
4. Add comments for optional vs required

---

## 8. Telemetry & Logging Verification

### Current Events (from code analysis)
- ✅ `billing_quota_check`
- ✅ `recipe_image_retry_*`
- ✅ `ingredient_auto_filled`
- ✅ `image_generated_with_cost`

### Recommendation
**Action**: Verify all events documented in:
- `docs/telemetry/` (if exists)
- Or create `docs/telemetry/events.md` with comprehensive list

---

## Execution Plan (Phased Approach)

### Phase A: Documentation Cleanup (SAFEST)
1. Archive Flux temp docs to `docs/implementation-history/`
2. Archive old implementation completion docs
3. Verify `.env.example` is complete
4. Document telemetry events

**Risk**: 🟢 MINIMAL - Files are reports, not dependencies

---

### Phase B: Unused Imports & References (LOW RISK)
1. Remove `generateRecipeInfographic` import from `stores/recipeStore.ts`
2. Run `npm run check:imports`
3. Run `pnpm lint`
4. Run `npx tsc --noEmit`

**Risk**: 🟢 LOW - Lint/TypeScript will catch breakage

---

### Phase C: Legacy Directory Deletion (MEDIUM RISK)
**Pre-flight checks:**
```bash
# 1. Verify zero imports
npm run check:imports

# 2. Full type check
npx tsc --noEmit

# 3. Lint check
pnpm lint
```

**If all pass:**
- Delete `/legacy` directory
- Commit with clear message

**Risk**: 🟡 MEDIUM - Protected by CI but permanent deletion

---

### Phase D: Root Test Scripts Investigation (REQUIRES INPUT)
1. Read each test file
2. Check git log for usage history
3. **Ask user**: Which scripts are still used manually?
4. Based on response: delete, archive, or document

**Risk**: 🔴 HIGH if deleted without confirmation

---

### Phase E: Legacy Gemini Image Code (DEFERRED)
1. Comment out `generateRecipeInfographic()` function
2. Monitor Flux stability for 2 weeks
3. If stable, delete function + helpers in follow-up

**Risk**: 🟢 LOW - Flux proven stable, just keeping safety margin

---

## Summary of Safety Levels

| Item | Risk | Action |
|------|------|--------|
| Temp Flux docs | 🟢 LOW | Archive immediately |
| Old implementation completion docs | 🟢 LOW | Archive immediately |
| Unused import in recipeStore | 🟢 LOW | Remove immediately |
| `.env.example` verification | 🟢 LOW | Verify/update |
| `/legacy` directory | 🟡 MEDIUM | Delete after CI checks |
| Root test scripts | 🔴 HIGH | **Needs user input** |
| Legacy Gemini image function | 🟡 MEDIUM | Comment out, delete later |
| Active Gemini text/image models | ⛔ DO NOT DELETE | Still in use |

---

## Pre-Execution Checklist

Before deleting ANYTHING with 🟡 MEDIUM or 🔴 HIGH risk:

- [ ] Run `npm run check:imports`
- [ ] Run `pnpm lint`
- [ ] Run `npx tsc --noEmit`
- [ ] Review git status (clean working tree)
- [ ] Create backup branch
- [ ] Get explicit user approval

---

## Next Steps

**Awaiting user decision:**
1. Approve Phase A (safe documentation moves)?
2. Approve Phase B (unused import removal)?
3. Provide input on root test scripts (Phase D)?
4. Approve Phase C after CI verification?

**User**: Please review and approve phases, or request modifications.

