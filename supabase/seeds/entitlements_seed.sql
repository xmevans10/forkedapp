-- Test user seed data for subscription validation
-- Creates deterministic test users with different subscription tiers
-- Run this against staging environment to test quota and subscription logic

-- Create test users in auth.users (deterministic UUIDs)
INSERT INTO auth.users (id, email, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin)
VALUES
  ('550e8400-e29b-41d4-a716-446655440001', 'test-free@fyp.app', NOW(), NOW(), NOW(), '{"provider": "email", "providers": ["email"]}', '{"test_user": true, "tier": "free"}', false),
  ('550e8400-e29b-41d4-a716-446655440002', 'test-plus@fyp.app', NOW(), NOW(), NOW(), '{"provider": "email", "providers": ["email"]}', '{"test_user": true, "tier": "plus"}', false),
  ('550e8400-e29b-41d4-a716-446655440003', 'test-pro@fyp.app', NOW(), NOW(), NOW(), '{"provider": "email", "providers": ["email"]}', '{"test_user": true, "tier": "pro"}', false),
  ('550e8400-e29b-41d4-a716-446655440004', 'test-trial@fyp.app', NOW(), NOW(), NOW(), '{"provider": "email", "providers": ["email"]}', '{"test_user": true, "tier": "trial"}', false)
ON CONFLICT (id) DO NOTHING;

-- Create corresponding profiles in public.users
INSERT INTO public.users (id, email, display_name, created_at, updated_at)
VALUES
  ('550e8400-e29b-41d4-a716-446655440001', 'test-free@fyp.app', 'Test Free User', NOW(), NOW()),
  ('550e8400-e29b-41d4-a716-446655440002', 'test-plus@fyp.app', 'Test Plus User', NOW(), NOW()),
  ('550e8400-e29b-41d4-a716-446655440003', 'test-pro@fyp.app', 'Test Pro User', NOW(), NOW()),
  ('550e8400-e29b-41d4-a716-446655440004', 'test-trial@fyp.app', 'Test Trial User', NOW(), NOW())
ON CONFLICT (id) DO NOTHING;

-- Create user entitlements with different tiers
INSERT INTO public.user_entitlements (
  id,
  user_id,
  tier,
  recipes_quota,
  images_quota,
  unlimited_images,
  subscription_status,
  current_period_start,
  current_period_end,
  created_at,
  updated_at
) VALUES
  -- Free tier: Basic limits
  ('660e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 'free', 10, 3, false, 'active', NOW(), NOW() + INTERVAL '30 days', NOW(), NOW()),
  -- Plus tier: Medium limits
  ('660e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440002', 'plus', 50, 20, false, 'active', NOW(), NOW() + INTERVAL '30 days', NOW(), NOW()),
  -- Pro tier: High limits
  ('660e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440003', 'pro', 200, 100, true, 'active', NOW(), NOW() + INTERVAL '30 days', NOW(), NOW()),
  -- Trial tier: Limited time access
  ('660e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440004', 'pro', 50, 25, false, 'trialing', NOW(), NOW() + INTERVAL '7 days', NOW(), NOW())
ON CONFLICT (user_id) DO UPDATE SET
  tier = EXCLUDED.tier,
  recipes_quota = EXCLUDED.recipes_quota,
  images_quota = EXCLUDED.images_quota,
  unlimited_images = EXCLUDED.unlimited_images,
  subscription_status = EXCLUDED.subscription_status,
  current_period_end = EXCLUDED.current_period_end,
  updated_at = NOW();

-- Reset usage counters for clean testing
-- Note: This assumes check_and_consume_usage has a reset parameter
-- If not available, manually reset any usage tracking tables here

-- Verify the data was inserted correctly
SELECT
  u.email,
  ue.tier,
  ue.recipes_quota,
  ue.images_quota,
  ue.unlimited_images,
  ue.subscription_status
FROM auth.users u
JOIN public.user_entitlements ue ON u.id = ue.user_id
WHERE u.email LIKE 'test-%@fyp.app'
ORDER BY u.email;

