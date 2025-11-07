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

## H) False Positives Explained - Updated January 2025

### ts-prune False Positives

The following categories of "unused" exports are **expected false positives** and should be ignored:

#### 1. Expo Router Screens (`app/*.tsx`)

**Why flagged**: `ts-prune` sees default exports like `export default function ScreenName()` that aren't explicitly imported.

**Why safe to ignore**: 
- Expo Router uses **file-based routing** - filenames themselves register routes
- Default exports are automatically discovered by the router at runtime
- Examples: `app/index.tsx`, `app/(tabs)/create.tsx`, `app/recipe/[id].tsx`

**Action**: Keep all screen components - they're required for routing.

#### 2. Barrel Files (`**/index.ts`)

**Why flagged**: Barrel files like `components/base/index.ts`, `services/index.ts` export many symbols that aren't directly imported by filename.

**Why safe to ignore**:
- Barrel files provide **import ergonomics** - `import { Button } from '@components/base'` instead of `import { Button } from '@components/base/Button'`
- They're used extensively via path aliases (`@components/*`, `@services/*`, etc.)
- Removing them would break hundreds of imports

**Action**: Keep all barrel files - they're part of the module system architecture.

#### 3. Type Definitions and Constants

**Why flagged**: Types, interfaces, and constants may not show up in static analysis if:
- Used via dynamic imports (`await import('@services/...')`)
- Used at runtime but not detected by static analysis
- Used by TypeScript compiler but not visible to `ts-prune`

**Why safe to ignore**:
- TypeScript types are used by the compiler for type checking
- Constants are used at runtime (e.g., `constants/config.ts` values)
- Dynamic imports are common in this codebase (e.g., `stores/recipeStore.ts`)

**Action**: Keep all types and constants - they're essential for type safety and runtime behavior.

### depcheck False Positives

#### 1. Path Aliases (`@stores/*`, `@services/*`, etc.)

**Why flagged**: `depcheck` doesn't understand TypeScript path aliases configured in `tsconfig.json`.

**Why safe to ignore**:
- Path aliases are configured in:
  - `tsconfig.json` (paths)
  - `babel.config.js` (module-resolver plugin)
  - `metro.config.js` (resolver.alias)
  - `jest.config.js` (moduleNameMapper)
- They work correctly at build/runtime/test time
- All 56 "missing dependency" warnings are path aliases

**Action**: Configured `.depcheckrc.json` to ignore path aliases. These warnings are now suppressed.

#### 2. Expo Dependencies (Some flagged as unused)

**Why flagged**: Some Expo packages may not show direct imports if:
- Used by Expo's build system (e.g., `expo-build-properties` in `app.config.ts`)
- Required by other Expo packages at runtime
- Used via native modules (not visible to static analysis)

**Why safe to ignore**:
- `expo-build-properties` - Used in `app.config.ts` plugins array (build-time configuration)
- `expo-file-system` - May be required by Expo image handling or other native modules
- `expo-sharing` - May be polyfilled by React Native's Share API in some contexts
- `expo-dev-client` - Required for development builds and Expo Go compatibility

**Action**: Keep Expo dependencies - they're required for the Expo ecosystem to function.

### Recent Cleanup (January 2025)

#### Removed Dependencies
- **`openai`** - No imports found, marked as "legacy" in docs. Removed from `package.json`.
- **`prop-types`** - No imports found, TypeScript project doesn't need runtime prop types. Removed from `package.json`.
- **`eslint-config-expo`** - Not used in custom `eslint.config.js`. Removed from `package.json`.

#### Added Configuration
- **`.depcheckrc.json`** - Created to ignore path aliases and reduce false positive warnings from depcheck.

### Recommended Approach

When running `npm run lint:unused`:

1. **Focus on code-level unused exports** (functions, classes) - these are actionable
2. **Ignore screen defaults** (`app/*.tsx`) - required for routing
3. **Ignore barrel file exports** (`**/index.ts`) - required for import ergonomics
4. **Ignore path alias warnings** - now suppressed via `.depcheckrc.json`
5. **Verify before removing** any dependency flagged by depcheck - check if it's used at build/runtime

The goal is to reduce noise and focus on **truly unused code** that can be safely removed.
