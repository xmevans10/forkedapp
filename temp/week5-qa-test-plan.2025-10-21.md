# Week 5 QA & Social Features Test Plan
**Date**: October 21, 2025  
**Sprint**: Week 5 - QA, Social & Feed Parity  
**Status**: 📋 **READY FOR EXECUTION**

---

## Overview

Week 5 focuses on comprehensive acceptance testing of social features, feed synchronization, search functionality, and share/export flows. This plan ensures all user-facing interactions work correctly after recent Flux migration and stabilization work.

---

## Pre-Test Setup

### Environment Requirements
- [ ] iOS device or simulator with latest app build
- [ ] Test account with published recipes (at least 5)
- [ ] Test account with draft recipes (at least 2)
- [ ] Second test account for follow/like/comment interactions
- [ ] Network monitoring tools enabled (Charles Proxy or similar)

### Data Preparation
- [ ] Clear AsyncStorage before testing: `AsyncStorage.clear()`
- [ ] Ensure test accounts have valid entitlements in `user_entitlements` table
- [ ] Verify Supabase RPC functions present: `get_recipe_comments`, `can_user_generate_recipe`, `can_user_generate_image`
- [ ] Check diagnostics screen shows green status for all billing functions

---

## Test Suite 1: Social Interactions (Core)

### 1.1 Likes & Saves from Feed
**Purpose:** Verify recipe engagement actions persist and update counts

**Test Steps:**
1. Navigate to feed tab (`app/(tabs)/index.tsx`)
2. Find a recipe card with 0 likes
3. Tap heart icon to like recipe
4. **Expected:** 
   - Heart icon fills with color immediately (optimistic update)
   - Like count increments by 1
   - Supabase `recipe_likes` table inserts new row
5. Navigate away and return to feed
6. **Expected:** Like persists (heart still filled)
7. Tap heart again to unlike
8. **Expected:** Count decrements, heart unfills
9. Repeat steps 3-8 for save/bookmark icon
10. **Expected:** Recipe appears in cookbook tab when saved

**Files Under Test:**
- `services/social.ts` - `likeRecipe()`, `saveRecipe()`
- `components/recipe/RecipeCard.tsx`
- `stores/socialStore.ts`

**Telemetry to Verify:**
- No specific telemetry event documented (gap identified)

**Pass Criteria:**
- [ ] Like/unlike works without errors
- [ ] Save/unsave works without errors
- [ ] Counts update immediately and persist after navigation
- [ ] No console errors or network failures

---

### 1.2 Likes & Saves from Recipe Modal
**Purpose:** Verify engagement actions work from detail view

**Test Steps:**
1. Open a recipe from feed (tap card)
2. Recipe modal opens (`components/recipe/RecipeModal.tsx`)
3. Tap like icon in header
4. **Expected:** Like registered, count updates
5. Close modal, reopen same recipe
6. **Expected:** Like persists
7. Repeat for save/bookmark action

**Pass Criteria:**
- [ ] Actions work identically to feed cards
- [ ] Modal state reflects saved/liked status on open
- [ ] No duplicate API calls (check network tab)

---

### 1.3 Follow/Unfollow Mechanics
**Purpose:** Verify user relationship management

**Test Steps:**
1. Navigate to another user's profile (`app/user/[username].tsx`)
2. Tap "Follow" button
3. **Expected:**
   - Button changes to "Following"
   - Follower count on target profile increments
   - Notification created for target user (`notifications` table)
4. Navigate to "Following" list from own profile
5. **Expected:** Target user appears in list
6. Unfollow target user
7. **Expected:** Removed from following list, button reverts

**Files Under Test:**
- `services/social.ts` - `followUser()`, `unfollowUser()`
- `services/notifications.ts` - `createNotification()`
- `app/followers-following/[userId].tsx`

**Telemetry to Verify:**
- No specific event documented (gap identified)

**Pass Criteria:**
- [ ] Follow/unfollow actions persist
- [ ] Counts update correctly on both profiles
- [ ] Notification appears in target user's notifications tab
- [ ] Following list accurate after actions

---

## Test Suite 2: Profile Stats & Recipe Counts

### 2.1 Profile Count Accuracy
**Purpose:** Verify `useRecipeCounts` hook provides accurate data

**Test Steps:**
1. Navigate to profile tab (`app/(tabs)/profile.tsx`)
2. Note displayed counts: Published, Drafts, Total
3. Open diagnostics screen (`app/diagnostics.tsx`)
4. Compare counts in diagnostics to profile display
5. **Expected:** Counts match exactly
6. Open Supabase dashboard, run manual queries:
   ```sql
   SELECT COUNT(*) FROM recipes WHERE user_id = '<user_id>' AND is_public = true;
   SELECT COUNT(*) FROM recipes WHERE user_id = '<user_id>' AND is_public = false;
   ```
7. **Expected:** Query results match app counts

**Files Under Test:**
- `hooks/useRecipeCounts.ts`
- `app/(tabs)/profile.tsx`

**Telemetry to Verify:**
- `counts_fetch_error` - Should NOT appear in logs
- `counts_mismatch_detected` - Should NOT appear if counts reconcile

**Pass Criteria:**
- [ ] Profile counts accurate within 1 (allow for race conditions)
- [ ] Diagnostics breakdown matches profile display
- [ ] No drift telemetry events logged
- [ ] Counts refresh after publishing/unpublishing recipe

---

### 2.2 Local Pending Recipes Tracking
**Purpose:** Verify local unpublished recipes counted correctly

**Test Steps:**
1. Generate new recipe but do NOT publish
2. Check profile: Local Pending count increments
3. Navigate to diagnostics
4. **Expected:** Breakdown shows: `Local Pending: 1`
5. Publish recipe
6. **Expected:** Local Pending decrements, Published increments

**Pass Criteria:**
- [ ] Local pending tracked accurately
- [ ] Transitions from pending → published on sync
- [ ] No stuck recipes in pending state

---

## Test Suite 3: Comments System

### 3.1 Comment Posting
**Purpose:** Verify comment creation and display

**Test Steps:**
1. Open a recipe modal (any public recipe)
2. Scroll to comments section
3. Tap "Add Comment" input
4. Type comment: "This looks delicious! 🍕"
5. Tap "Post" button
6. **Expected:**
   - Comment appears immediately
   - Avatar and username displayed
   - Timestamp shows "just now"
   - Comment count increments
7. Close modal, reopen
8. **Expected:** Comment persists, count accurate

**Files Under Test:**
- `services/comments.ts` - `createComment()`
- `components/recipe/RecipeModal.tsx`
- Supabase RPC: `get_recipe_comments`

**Telemetry to Verify:**
- No specific event documented (gap identified)

**Pass Criteria:**
- [ ] Comment posts without errors
- [ ] Displays correctly with author info
- [ ] Persists after navigation
- [ ] Count updates accurately

---

### 3.2 Comment Deletion
**Purpose:** Verify comment removal by author

**Test Steps:**
1. Find one of your own comments (from previous test)
2. Long-press or tap delete icon
3. Confirm deletion
4. **Expected:**
   - Comment removed from list
   - Comment count decrements
5. Reload comments
6. **Expected:** Comment stays deleted

**Files Under Test:**
- `services/comments.ts` - `deleteComment()`

**Pass Criteria:**
- [ ] Author can delete own comments
- [ ] Non-author cannot see delete option
- [ ] Deletion persists
- [ ] Count accurate after deletion

---

### 3.3 Comment Pagination
**Purpose:** Verify comment loading with many comments

**Test Steps:**
1. Use bot script to create 25 comments on a test recipe:
   ```bash
   # TODO: Create comment seeding script if doesn't exist
   ```
2. Open recipe modal
3. Scroll to comments
4. **Expected:** Initial 20 comments load
5. Scroll to bottom
6. **Expected:** "Load More" button appears
7. Tap "Load More"
8. **Expected:** Remaining 5 comments load

**Pass Criteria:**
- [ ] Pagination loads 20 per page
- [ ] "Load More" appears when more comments exist
- [ ] No duplicate comments displayed
- [ ] Performance acceptable (< 2s per page)

---

## Test Suite 4: Search Functionality

### 4.1 Basic Search
**Purpose:** Verify recipe search by title/ingredients

**Test Steps:**
1. Navigate to search modal/screen
2. Type "chocolate" in search bar
3. **Expected:**
   - Results appear after typing stops (debounced)
   - Only recipes containing "chocolate" in title/ingredients shown
4. Clear search, type "vegan"
5. **Expected:**
   - Recipes with "vegan" dietary tag appear
   - Recipes with "vegan" in description appear
6. Test empty search: ""
7. **Expected:** No results or trending/popular recipes shown

**Files Under Test:**
- `services/search.ts`
- `app/searchresults.tsx`
- `components/search/SearchModal.tsx`

**Telemetry to Verify:**
- No specific event documented (gap identified)

**Pass Criteria:**
- [ ] Search returns relevant results
- [ ] Debouncing prevents excessive API calls (< 1 call per 500ms typing)
- [ ] Empty search handled gracefully
- [ ] Results match Supabase data

---

### 4.2 Search Filters
**Purpose:** Verify filter options narrow results

**Test Steps:**
1. Search for "pasta"
2. Apply filter: Difficulty = "Easy"
3. **Expected:** Only easy pasta recipes shown
4. Add filter: Dietary = "Vegetarian"
5. **Expected:** Results further narrowed
6. Clear all filters
7. **Expected:** Full "pasta" results return

**Pass Criteria:**
- [ ] Filters combine correctly (AND logic)
- [ ] Filter state persists during search session
- [ ] Clearing filters restores full results

---

## Test Suite 5: Feed Pagination & Synchronization

### 5.1 Feed Pagination
**Purpose:** Verify infinite scroll loads all recipes

**Test Steps:**
1. Navigate to feed tab
2. Scroll to bottom of initial load (typically 20 recipes)
3. **Expected:** Loading spinner appears
4. **Expected:** Next 20 recipes load
5. Continue scrolling until reaching end of all recipes
6. **Expected:** "No more recipes" or similar message

**Files Under Test:**
- `app/(tabs)/index.tsx`
- `stores/recipeStore.ts` or feed fetching logic

**Pass Criteria:**
- [ ] Pagination loads without duplicates
- [ ] No gaps in recipe sequence
- [ ] Loading states clear after load
- [ ] Performance acceptable (< 3s per page)

---

### 5.2 Feed Refresh (Pull-to-Refresh)
**Purpose:** Verify feed updates with new content

**Test Steps:**
1. View feed with existing recipes
2. In separate device/browser, publish a new recipe as test user
3. Return to feed, pull down to refresh
4. **Expected:**
   - Refresh spinner appears
   - New recipe appears at top of feed
   - Existing recipes remain in order
5. Test with no new content
6. **Expected:** Refresh completes, no duplicates

**Pass Criteria:**
- [ ] New recipes appear after refresh
- [ ] No duplicate recipe cards
- [ ] Refresh animation smooth
- [ ] Feed order maintains integrity

---

### 5.3 Feed Synchronization After Actions
**Purpose:** Verify feed reflects user interactions

**Test Steps:**
1. Like a recipe from feed
2. Navigate to another tab, return to feed
3. **Expected:** Like persists on recipe card
4. Save a recipe
5. Navigate to cookbook tab
6. **Expected:** Saved recipe appears
7. Unsave recipe from cookbook
8. Return to feed
9. **Expected:** Bookmark icon empty on original card

**Pass Criteria:**
- [ ] Feed state consistent after navigation
- [ ] Actions from other screens reflected in feed
- [ ] No stale data displayed

---

## Test Suite 6: Share & Export Flows

### 6.1 Recipe Sharing
**Purpose:** Verify native share sheet integration

**Test Steps:**
1. Open a recipe modal
2. Tap "Share" button
3. **Expected:** Native iOS share sheet appears
4. **Expected:** Share content includes:
   - Recipe title
   - Brief description or first line
   - Deep link: `forked://recipe/<id>` or web URL
5. Share via Messages to test contact
6. Open link in Messages
7. **Expected:** App opens to recipe detail (if app installed)

**Files Under Test:**
- `components/recipe/RecipeModal.tsx` or share handler
- Deep linking configuration in `app.config.ts`

**Telemetry to Verify:**
- No specific event documented - **SHOULD ADD**: `recipe_shared` event

**Pass Criteria:**
- [ ] Share sheet opens without errors
- [ ] Share content formatted correctly
- [ ] Deep link opens app (if installed)
- [ ] Fallback to web URL works (if applicable)

---

### 6.2 Export to Markdown/PDF (If Implemented)
**Purpose:** Verify export functionality

**Test Steps:**
1. Open recipe modal
2. Tap "Export" or "..." menu
3. Select "Export as Markdown"
4. **Expected:** File saved to device or share sheet appears
5. Open exported file
6. **Expected:**
   - Recipe title, ingredients, steps formatted as markdown
   - Image link included (if present)

**Status:** ⚠️ **Feature may not be implemented** - If not present, document as deferred

**Pass Criteria:**
- [ ] Export generates valid file
- [ ] Content accurate and readable
- [ ] User can access/share exported file

---

## Test Suite 7: Manual Recipe & Remix Flows

### 7.1 Manual Recipe Creation
**Purpose:** Verify manual entry matches AI generation quality

**Test Steps:**
1. Navigate to create tab
2. Tap "Manual" or "Create Manually" button
3. Fill in all fields:
   - Title: "Grandma's Apple Pie"
   - Description: "Classic apple pie recipe"
   - Ingredients: ["6 apples", "2 cups flour", "1/2 cup sugar"]
   - Steps: ["Peel apples", "Mix dry ingredients", "Bake at 350°F"]
4. Tap "Preview"
5. **Expected:** Preview shows all entered data correctly
6. Tap "Publish"
7. **Expected:**
   - Recipe appears in profile (published count increments)
   - Recipe visible in feed
   - All fields display correctly in modal

**Files Under Test:**
- `components/create/ManualRecipeForm.tsx`
- `services/recipes.ts` - manual recipe insertion
- `stores/recipeStore.ts`

**Reference:** `qa-evidence/manual-and-remix-implementation.md`

**Pass Criteria:**
- [ ] Manual creation workflow smooth
- [ ] Validation catches missing required fields
- [ ] Published manual recipe indistinguishable from AI recipe in feed
- [ ] Image upload works (if implemented)

---

### 7.2 Recipe Remix
**Purpose:** Verify remix creates linked derivative recipe

**Test Steps:**
1. Open a public recipe (not your own)
2. Tap "Remix" button
3. **Expected:** Recipe editor opens with pre-filled data
4. Modify title: "My Twist on <Original Title>"
5. Modify ingredients: Add "1 tsp cinnamon"
6. Tap "Publish"
7. **Expected:**
   - New recipe created in database
   - `original_recipe_id` field points to source recipe
   - Attribution shown: "Remixed from @originalauthor"
8. Open original recipe
9. **Expected:** Remix count incremented

**Files Under Test:**
- `services/recipes.ts` - remix logic
- `components/recipe/RemixModal.tsx`
- Database: `recipes.original_recipe_id` FK constraint

**Reference:** `qa-evidence/manual-and-remix-implementation.md`

**Telemetry to Verify:**
- `remix_started`, `remix_completed`, `remix_failed`

**Pass Criteria:**
- [ ] Remix creates new recipe with link to original
- [ ] Attribution displayed correctly
- [ ] Original author receives notification
- [ ] Remix count accurate on original recipe

---

## Test Suite 8: Regression Tests (Critical Paths)

### 8.1 Core Recipe Generation (AI)
**Purpose:** Ensure Flux/billing changes didn't break generation

**Test Steps:**
1. Navigate to create tab
2. Enter prompt: "Spicy Korean fried chicken"
3. Select style: "Street Food"
4. Tap "Generate"
5. **Expected:**
   - Generating modal shows progress
   - Text generation completes (< 30s)
   - Image generation completes with Flux (< 60s)
   - **Telemetry:** `image_generated` with `modelName: 'flux-pro-1.1'`
6. Verify preview shows:
   - Title, description, ingredients, steps
   - Flux-generated image
7. Publish recipe
8. **Expected:** Appears in feed and profile

**Pass Criteria:**
- [ ] End-to-end AI generation works
- [ ] Flux image generated (not placeholder)
- [ ] Cost logged: $0.04 per image
- [ ] No quota errors for paid tier users

---

### 8.2 Image Retry After Quota Skip
**Purpose:** Verify retry UX works after quota exhaustion

**Test Steps:**
1. Artificially exhaust image quota:
   - Option A: Set `images_quota = 0` in `user_entitlements` for test user
   - Option B: Generate images until quota hit
2. Generate new recipe
3. **Expected:**
   - Recipe generated without image
   - Message: "Image generation paused – auto-retry in X mins" (if cooldown)
   - OR: "Quota exceeded – upgrade for more"
4. If quota restored or cooldown elapsed:
   - Open recipe detail
   - Tap "Retry Image" button
5. **Expected:**
   - Image generation succeeds
   - Recipe updated with new image
   - **Telemetry:** `recipe_image_retry_success`

**Pass Criteria:**
- [ ] Recipe generation not blocked by image failure
- [ ] Retry button appears when appropriate
- [ ] Retry works after quota restored
- [ ] User messaging clear and actionable

---

## Test Suite 9: Edge Cases & Error Handling

### 9.1 Network Failures
**Purpose:** Verify graceful degradation

**Test Steps:**
1. Enable airplane mode
2. Try to like a recipe
3. **Expected:** Error toast: "No internet connection"
4. Try to load feed
5. **Expected:** Cached recipes shown OR "No internet" message
6. Disable airplane mode
7. Retry actions
8. **Expected:** Actions succeed when connection restored

**Pass Criteria:**
- [ ] No app crashes on network failure
- [ ] Error messages user-friendly
- [ ] Optimistic updates revert on failure
- [ ] Retry logic works

---

### 9.2 Concurrent Actions (Race Conditions)
**Purpose:** Verify no duplicate likes/saves from rapid taps

**Test Steps:**
1. Rapidly tap like button 5 times in 1 second
2. **Expected:**
   - Only 1 like registered
   - No duplicate API calls (check network tab)
   - Button state stable after taps
3. Repeat for save/follow buttons

**Pass Criteria:**
- [ ] Debouncing prevents duplicate actions
- [ ] No "already liked" errors in console
- [ ] Button disabled during API call

---

## Post-Test Activities

### Data Collection
- [ ] Export telemetry buffer from test device
- [ ] Review Supabase logs for errors during test window
- [ ] Screenshot any bugs or unexpected behavior
- [ ] Note performance issues (slow loads, laggy animations)

### Documentation
- [ ] Update `qa-evidence/QA_FINDINGS_REPORT.md` with results
- [ ] Create bug tickets for any failures
- [ ] Document deferred features (e.g., export to PDF)
- [ ] Update `temp/week5-qa-results.2025-10-XX.md` with pass/fail summary

### Telemetry Gaps Identified
During test planning, the following telemetry events were found missing:
- `recipe_liked` / `recipe_unliked`
- `recipe_saved` / `recipe_unsaved`
- `user_followed` / `user_unfollowed`
- `recipe_shared`
- `comment_posted` / `comment_deleted`
- `search_performed`

**Recommendation:** Add these events in Week 6 observability work.

---

## Exit Criteria for Week 5

Per `TECHNICAL_PLAN.md` section 6.3:
> "QA sign-off for core and social loops; share/export functioning or intentionally deferred with rationale."

**Week 5 Complete When:**
- [ ] All Test Suite 1-7 executed (Suite 8-9 optional but recommended)
- [ ] ≥90% of tests pass (critical paths must pass)
- [ ] Bugs triaged: P0/P1 fixed, P2/P3 documented
- [ ] Manual/remix QA complete (reference existing `qa-evidence/manual-and-remix-implementation.md`)
- [ ] Share/export status documented (working, partially working, or deferred with reason)
- [ ] Feed synchronization verified (counts accurate, pagination working)
- [ ] Social features acceptance complete (likes, saves, follows, comments)
- [ ] QA results document created with evidence (screenshots, logs)

---

## Estimated Execution Time

| Test Suite | Time Estimate | Priority |
|------------|---------------|----------|
| Suite 1: Social Interactions | 2 hours | P0 |
| Suite 2: Profile Stats | 1 hour | P0 |
| Suite 3: Comments | 1.5 hours | P1 |
| Suite 4: Search | 1 hour | P1 |
| Suite 5: Feed Pagination | 1.5 hours | P0 |
| Suite 6: Share/Export | 1 hour | P2 |
| Suite 7: Manual/Remix | 2 hours | P1 |
| Suite 8: Regression | 1 hour | P0 |
| Suite 9: Edge Cases | 1 hour | P2 |
| **Total** | **12 hours** | - |

**Recommended Schedule:**
- Day 1 (4 hours): Suites 1, 2, 5 (core social & feed)
- Day 2 (4 hours): Suites 3, 4, 7 (comments, search, manual/remix)
- Day 3 (4 hours): Suites 6, 8, 9 + documentation

---

## Success Metrics

| Metric | Target | Source |
|--------|--------|--------|
| Test pass rate | ≥90% | This test plan execution |
| Critical path pass rate | 100% | Suite 1, 2, 5, 8 |
| P0/P1 bugs found | Document all | Bug tracker |
| P0 bugs remaining | 0 | Week 5 exit criteria |
| Feed count accuracy | 100% | `useRecipeCounts` telemetry |
| Image retry success rate | ≥80% | `recipe_image_retry_success` events |

---

**Plan Owner:** QA / Engineering  
**Execution Window:** Week 5 (Oct 21-25, 2025 estimated)  
**Results Document:** `temp/week5-qa-results.2025-10-XX.md` (to be created)



