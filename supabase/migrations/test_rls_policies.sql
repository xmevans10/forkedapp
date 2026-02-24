-- RLS Policy Validation Tests
-- Run these queries to verify RLS policies are working correctly
-- Execute as authenticated user (not service role) to test client restrictions

-- ============================================
-- Test 1: User cannot INSERT into user_entitlements
-- Expected: Should fail with RLS policy violation
-- ============================================
-- This should FAIL (no INSERT policy exists for users)
/*
INSERT INTO public.user_entitlements (user_id, tier, recipes_quota)
VALUES (auth.uid(), 'pro', 999999);
*/

-- ============================================
-- Test 2: User cannot UPDATE tier/quota/billing fields in user_entitlements
-- Expected: Should fail with trigger exception
-- ============================================
-- This should FAIL (trigger blocks sensitive field updates)
/*
UPDATE public.user_entitlements 
SET tier = 'pro', recipes_quota = 999999 
WHERE user_id = auth.uid();
*/

-- ============================================
-- Test 3: User cannot INSERT into usage_logs
-- Expected: Should fail with RLS policy violation
-- ============================================
-- This should FAIL (user INSERT policy was removed)
/*
INSERT INTO public.usage_logs (user_id, event_type)
VALUES (auth.uid(), 'test_event');
*/

-- ============================================
-- Test 4: User can only read their own entitlements
-- Expected: Should only return own row
-- ============================================
-- This should SUCCEED and return only the current user's entitlement
SELECT * FROM public.user_entitlements WHERE user_id = auth.uid();

-- ============================================
-- Test 5: User cannot read other users' entitlements
-- Expected: Should return empty result
-- ============================================
-- Replace 'OTHER_USER_ID' with a different user's UUID
-- This should return EMPTY (RLS blocks access)
/*
SELECT * FROM public.user_entitlements 
WHERE user_id = 'OTHER_USER_ID'::uuid;
*/

-- ============================================
-- Test 6: User cannot manage rate_limits
-- Expected: Should fail with RLS policy violation
-- ============================================
-- This should FAIL (only service role can manage rate limits)
/*
INSERT INTO public.rate_limits (scope, "window", count)
VALUES ('user:' || auth.uid()::text || ':12345', 12345, 1);
*/

-- ============================================
-- Test 7: Storage upload requires user_id prefix
-- Expected: Upload to wrong path should fail
-- ============================================
-- This should FAIL (path must start with user's UUID)
-- Note: Test this via Supabase Storage API, not SQL
-- Attempt to upload to: 'other-user-id/file.jpg' should fail
-- Upload to: auth.uid()::text || '/file.jpg' should succeed

-- ============================================
-- Test 7b: Avatars upload requires user_id prefix
-- Expected: Upload to wrong path should fail
-- ============================================
-- This should FAIL (path must start with user's UUID)
-- Note: Test this via Supabase Storage API, not SQL
-- Attempt to upload to: 'other-user-id/avatar.jpg' should fail
-- Upload to: auth.uid()::text || '/avatar.jpg' should succeed

-- ============================================
-- Test 8: User can read features table
-- Expected: Should return feature list
-- ============================================
-- This should SUCCEED (authenticated users can read features)
SELECT * FROM public.features;

-- ============================================
-- Test 9: User cannot INSERT/UPDATE features
-- Expected: Should fail with RLS policy violation
-- ============================================
-- This should FAIL (only service role can manage features)
/*
INSERT INTO public.features (id, daily_limit, description)
VALUES ('test_feature', 10, 'Test feature');
*/

-- ============================================
-- Test 10: User cannot INSERT notifications directly
-- Expected: Should fail with RLS policy violation
-- ============================================
-- This should FAIL (use create_notification_secure RPC instead)
/*
INSERT INTO public.notifications (user_id, type, actor_id)
VALUES ('OTHER_USER_ID'::uuid, 'like', auth.uid());
*/

-- ============================================
-- Test 11: User cannot INSERT comment mentions for others' comments
-- Expected: Should fail with RLS policy violation
-- ============================================
-- This should FAIL unless the comment belongs to auth.uid()
/*
INSERT INTO public.comment_mentions (comment_id, mentioned_user_id)
VALUES ('OTHER_COMMENT_ID'::uuid, auth.uid());
*/

-- ============================================
-- Test 12: User cannot INSERT recipe generations directly
-- Expected: Should fail with RLS policy violation
-- ============================================
-- This should FAIL (insert via service role or security definer RPC only)
/*
INSERT INTO public.recipe_generations (user_id, feature)
VALUES (auth.uid(), 'recipe_package');
*/

-- ============================================
-- Test 13: User cannot change ownership on UPDATE
-- Expected: Should fail with RLS policy violation
-- ============================================
-- Recipes: should fail if attempting to set user_id to another user
/*
UPDATE public.recipes
SET user_id = 'OTHER_USER_ID'::uuid
WHERE user_id = auth.uid()
LIMIT 1;
*/

-- Users: should fail if attempting to set id to another user
/*
UPDATE public.users
SET id = 'OTHER_USER_ID'::uuid
WHERE id = auth.uid();
*/

-- Recipe sessions: should fail if attempting to set user_id to another user
/*
UPDATE public.recipe_sessions
SET user_id = 'OTHER_USER_ID'::uuid
WHERE user_id = auth.uid()
LIMIT 1;
*/

-- ============================================
-- Verification Queries (Run as service role)
-- ============================================

-- Verify trigger exists
SELECT tgname, tgenabled 
FROM pg_trigger 
WHERE tgrelid = 'public.user_entitlements'::regclass 
AND tgname = 'prevent_entitlement_escalation';

-- Verify policies exist
SELECT schemaname, tablename, policyname, cmd 
FROM pg_policies 
WHERE schemaname = 'public' 
AND tablename IN ('user_entitlements', 'usage_logs', 'rate_limits', 'features')
ORDER BY tablename, policyname;

-- Verify RLS is enabled
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename IN ('user_entitlements', 'usage_logs', 'rate_limits', 'features')
ORDER BY tablename;
