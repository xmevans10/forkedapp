# Unused Code Audit – January 2025

## Status: ✅ COMPLETE

**Completion Date**: January 2025  
**Initial Audit**: 558 exported symbols flagged by `ts-prune`, 782 exports with zero external references  
**Safe Removals**: 4 items removed (100% complete)  
**Manual Reviews**: 3 items reviewed and resolved (100% complete)  
**Follow-up Guardrails**: 3 items implemented (100% complete)

## A) Summary

- `ts-prune` flagged **558** exported symbols (see `.audit/ts-prune.txt`).
- Custom call-graph (`scripts/audit-call-graph.js`) flagged **782** exports with zero external references (`.audit/call-graph-unused.json`).
- `depcheck` reported **6** unused runtime deps, **5** unused devDeps, and **56** missing path aliases (largely false positives from Expo/alias usage) in `.audit/depcheck.json`.
- ESLint reported **0** `no-unused-vars` issues in `.audit/eslint.json`.
- After cross-checking for navigation, dynamic imports, and docs/tests, **4** high-confidence removals were applied in this patch (`.audit/unused-code.patch`).

## B) Safe Removals (Confidence ≥ 70)

| Item Type | Path / Export | Evidence | Cross-check Verdict | Confidence | Suggested Action |
| --- | --- | --- | --- | --- | --- |
| file | `components/cookbook/PublishedSection.tsx` | call-graph `.audit/call-graph-unused.json:1004-1010`; `ts-prune` `.audit/ts-prune.txt:418` | Not exported via cookbook index, no navigation references, Expo router files unchanged ⇒ safe to delete entire component | 90 | `git rm components/cookbook/PublishedSection.tsx` |
| export | `services/cleanup.ts` → `cleanupTestRecipes` | call-graph `.audit/call-graph-unused.json:3227-3233`; `ts-prune` `.audit/ts-prune.txt:218` | Only sibling `cleanupUserRecipes` is used via diagnostics hook; no CLI/tests reference dev-only variant ⇒ drop export | 85 | Remove function (see patch) |
| export | `services/comments.ts` → `getRecipeCommentCount` | call-graph `.audit/call-graph-unused.json:3248-3255`; `ts-prune` `.audit/ts-prune.txt:173` | Comment UI relies on `getRecipeComments` + Supabase RPC for counts; no imports/tests ⇒ remove helper | 85 | Remove function |
| export | `services/comments.ts` → `canDeleteComment` | call-graph `.audit/call-graph-unused.json:3238-3244`; `ts-prune` `.audit/ts-prune.txt:176` | RLS + `deleteComment` already enforce authorship; no React usage or tests ⇒ remove helper | 80 | Remove function |

Each “Why safe” combines call-graph zero-reference proof with repo searches for navigation/tests. No Expo-router or side-effect modules touched.

## C) Manual Review Items (Confidence 40–69) - ✅ RESOLVED

| Item Type | Path / Export | Evidence | Decision | Status |
| --- | --- | --- | --- | --- |
| export | `services/pushNotifications.ts` → `cancelScheduledNotification` | call-graph `.audit/call-graph-unused.json:5148-5156`; `ts-prune` `.audit/ts-prune.txt:206` | **KEPT** - Added comment noting future use for scheduled notifications (meal reminders, cooking timers). Function retained for future features. | ✅ Resolved |
| export | `services/recommendation/ranker.ts` → `rankRecipes` | call-graph `.audit/call-graph-unused.json:6043-6049`; `ts-prune` `.audit/ts-prune.txt:532` | **MADE INTERNAL** - Removed `export` keyword. Function is used internally by `scoreAndRankCandidates` (line 295) but not part of public API. Now internal-only. | ✅ Resolved |
| interface | `utils/analytics.ts` → `CookingSessionStartEvent` | call-graph `.audit/call-graph-unused.json:7748-7753`; `ts-prune` `.audit/ts-prune.txt:302` | **KEPT INTERNAL** - Already internal (not exported). Type is used internally by `Analytics.trackCookingSessionStart` (line 380). No change needed - remains internal. | ✅ Resolved |

### Resolution Summary

- **`cancelScheduledNotification`**: Kept with documentation comment explaining future use case for scheduled notification features
- **`rankRecipes`**: Made internal-only by removing `export` keyword (used internally by `scoreAndRankCandidates`)
- **`CookingSessionStartEvent`**: Already internal, no action needed

## D) Applied Diffs

```diff
diff --git a/services/cleanup.ts b/services/cleanup.ts
index d7066f0..5cc4dd5 100644
--- a/services/cleanup.ts
+++ b/services/cleanup.ts
@@ -63,50 +63,3 @@ export async function cleanupUserRecipes(userId: string): Promise<{
     return { deleted, errors: [errorMsg] };
   }
 }
-
-/**
- * Cleanup test/seed recipes (dev only)
- * Use with caution - requires appropriate permissions
- */
-export async function cleanupTestRecipes(): Promise<{
-  deleted: number;
-  errors: string[];
-}> {
-  let deleted = 0;
-  const errors: string[] = [];
-
-  try {
-    // Only delete recipes with obvious test patterns in title
-    const { data: recipes, error: fetchError } = await supabase
-      .from('recipes')
-      .select('id, title, user_id')
-      .or('title.ilike.%test%,title.ilike.%demo%,title.ilike.%sample%');
-
-    if (fetchError) throw fetchError;
-
-    if (!recipes || recipes.length === 0) {
-      return { deleted: 0, errors: [] };
-    }
-
-    console.log(`[Cleanup] Found ${recipes.length} test recipes`);
-
-    for (const recipe of recipes) {
-      const { error: deleteError } = await supabase
-        .from('recipes')
-        .delete()
-        .eq('id', recipe.id);
-
-      if (deleteError) {
-        errors.push(`${recipe.title}: ${deleteError.message}`);
-      } else {
-        deleted++;
-      }
-    }
-
-    return { deleted, errors };
-  } catch (error) {
-    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
-    return { deleted, errors: [errorMsg] };
-  }
-}

diff --git a/services/comments.ts b/services/comments.ts
index b13b712..297b773 100644
--- a/services/comments.ts
+++ b/services/comments.ts
@@ -34,27 +34,6 @@ export async function getRecipeComments(
     return { data: null, error };
   }
 }
-
-/**
- * Get comment count for a recipe
- */
-export async function getRecipeCommentCount(recipeId: string): Promise<number> {
-  try {
-    const { data, error } = await supabase.rpc('get_recipe_comment_count', {
-      p_recipe_id: recipeId,
-    });
-
-    if (error) {
-      console.error('Error getting comment count:', error);
-      return 0;
-    }
-
-    return data || 0;
-  } catch (error) {
-    console.error('getRecipeCommentCount failed:', error);
-    return 0;
-  }
-}
@@ -139,29 +118,3 @@ export async function deleteComment(
     return { success: false, error };
   }
 }
-
-/**
- * Check if a user can delete a comment (is the author)
- */
-export async function canDeleteComment(
-  commentId: string,
-  userId: string
-): Promise<boolean> {
-  try {
-    const { data, error } = await supabase
-      .from('comments')
-      .select('user_id')
-      .eq('id', commentId)
-      .single();
-
-    if (error || !data) {
-      return false;
-    }
-
-    return data.user_id === userId;
-  } catch (error) {
-    console.error('canDeleteComment failed:', error);
-    return false;
-  }
-}
```

> `components/cookbook/PublishedSection.tsx` is removed via `git rm`; see `.audit/unused-code.patch` for the full deletion diff.

Full patch captured in `.audit/unused-code.patch`.

## E) Apply / Verify / Rollback

```bash
# create branch & apply staged patch
git checkout -b chore/unused-code-prune
git apply .audit/unused-code.patch

# optional: review staged diff
git diff --staged
```

```bash
# VERIFY
npx ts-prune --ignoreTests --ignore "scripts/.*" --ignore "e2e/.*"
npx depcheck --json
npx eslint . -f stylish
```

```bash
# Rollback
git restore -SW . && git checkout -
```

## F) Notable Exclusions

- Expo Router screen defaults (e.g., `app/*.tsx`) flagged by `ts-prune` but kept – filenames drive runtime registration.
- Barrel files (`components/**/index.ts`, `services/index.ts`) flagged widely; retained to preserve import ergonomics.
- Push notification helpers and recommendation modules appear unused but align with docs/roadmap – parked in “Manual Check”.

## G) Follow-up Guardrails - ✅ IMPLEMENTED

| Item | Status | Implementation Details |
| --- | --- | --- |
| Add `npm run lint:unused` script | ✅ Complete | Added to `package.json`: `"lint:unused": "ts-prune --ignoreTests --ignore 'scripts/.*' --ignore 'e2e/.*' && depcheck || true"` |
| CI job for unused code detection | ✅ Complete | Created `.github/workflows/unused-code-check.yml` - runs on PRs and pushes to main/develop. Non-blocking (warns only). |
| Document call-graph audit script | ✅ Complete | Added entry to `docs/OVERVIEW/appendices/scripts.md` explaining usage and purpose for future audits. |

### Implementation Details

1. **npm script** (`package.json`):
   - Runs `ts-prune` with test/script exclusions
   - Runs `depcheck` for dependency analysis
   - Uses `|| true` to make non-blocking for CI

2. **CI workflow** (`.github/workflows/unused-code-check.yml`):
   - Triggers on PRs and pushes to main/develop branches
   - Runs `npm run lint:unused`
   - Non-blocking (continues on error)
   - Posts PR comment if unused code detected (warning only)

3. **Documentation** (`docs/OVERVIEW/appendices/scripts.md`):
   - Added entry for `scripts/audit-call-graph.js`
   - Explains usage: `node scripts/audit-call-graph.js [output-path]`
   - Documents output format and how to use for future audits

**Note**: ESLint `@typescript-eslint/no-unused-vars` strict mode was already enabled and clean - no changes needed.
