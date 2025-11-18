-- Create specialized bot users for recipe generation
-- This migration creates 5 new bot users and updates the existing Forked Chef bot to "Forked Bot"
-- Note: auth.users entries must be created separately via Supabase Admin API or dashboard
-- The public.users entries will be created here with specific UUIDs

-- First, update the existing Forked Chef bot to "Forked Bot"
UPDATE public.users
SET 
  display_name = 'Forked Bot',
  username = 'forkedbot',
  bio = 'Your AI sous-chef sharing creative recipes from around the world 🤖'
WHERE id = 'facbfa0d-60b0-43c2-8fb2-28d8192f5670'::uuid;

-- Create bot user entries in public.users
-- These UUIDs will be used when creating auth.users entries
-- Marco Rossi - Italian Cuisine Specialist
INSERT INTO public.users (id, username, display_name, bio, has_completed_onboarding)
VALUES (
  'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid,
  'marcorossi_italian',
  'Marco Rossi',
  'Passionate Italian chef sharing authentic recipes from Nonna''s kitchen 🇮🇹',
  true
)
ON CONFLICT (id) DO UPDATE SET
  username = EXCLUDED.username,
  display_name = EXCLUDED.display_name,
  bio = EXCLUDED.bio;

-- Sofia Chen - Asian Fusion Specialist
INSERT INTO public.users (id, username, display_name, bio, has_completed_onboarding)
VALUES (
  'b2c3d4e5-f6a7-8901-bcde-f23456789012'::uuid,
  'sofia_chen_chef',
  'Sofia Chen',
  'Chef blending traditional Asian flavors with modern techniques 🥢',
  true
)
ON CONFLICT (id) DO UPDATE SET
  username = EXCLUDED.username,
  display_name = EXCLUDED.display_name,
  bio = EXCLUDED.bio;

-- Carlos Mendez - Latin American Specialist
INSERT INTO public.users (id, username, display_name, bio, has_completed_onboarding)
VALUES (
  'c3d4e5f6-a7b8-9012-cdef-345678901234'::uuid,
  'carlos_mendez_cooks',
  'Carlos Mendez',
  'Bringing vibrant Latin American flavors to your kitchen 🌮',
  true
)
ON CONFLICT (id) DO UPDATE SET
  username = EXCLUDED.username,
  display_name = EXCLUDED.display_name,
  bio = EXCLUDED.bio;

-- Emma Thompson - Mediterranean Specialist
INSERT INTO public.users (id, username, display_name, bio, has_completed_onboarding)
VALUES (
  'd4e5f6a7-b8c9-0123-def0-456789012345'::uuid,
  'emma_thompson_food',
  'Emma Thompson',
  'Mediterranean diet enthusiast sharing healthy, flavorful recipes 🥗',
  true
)
ON CONFLICT (id) DO UPDATE SET
  username = EXCLUDED.username,
  display_name = EXCLUDED.display_name,
  bio = EXCLUDED.bio;

-- James Mitchell - BBQ & Grilling Specialist
INSERT INTO public.users (id, username, display_name, bio, has_completed_onboarding)
VALUES (
  'e5f6a7b8-c9d0-1234-ef01-567890123456'::uuid,
  'james_mitchell_bbq',
  'James Mitchell',
  'Smoke master sharing the best BBQ and grilling techniques 🔥',
  true
)
ON CONFLICT (id) DO UPDATE SET
  username = EXCLUDED.username,
  display_name = EXCLUDED.display_name,
  bio = EXCLUDED.bio;

-- Update RLS policy to allow all bots to manage their generation logs
DROP POLICY IF EXISTS "Bot can manage own generation logs" ON bot_generation_log;

CREATE POLICY "Bots can manage own generation logs" ON bot_generation_log
  FOR ALL USING (
    user_id IN (
      'facbfa0d-60b0-43c2-8fb2-28d8192f5670'::uuid, -- Forked Bot
      'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid, -- Marco Rossi
      'b2c3d4e5-f6a7-8901-bcde-f23456789012'::uuid, -- Sofia Chen
      'c3d4e5f6-a7b8-9012-cdef-345678901234'::uuid, -- Carlos Mendez
      'd4e5f6a7-b8c9-0123-def0-456789012345'::uuid, -- Emma Thompson
      'e5f6a7b8-c9d0-1234-ef01-567890123456'::uuid  -- James Mitchell
    )
  );

-- Add comment with bot IDs for reference
COMMENT ON TABLE bot_generation_log IS 'Bot generation logs. Bot IDs: Forked Bot (facbfa0d-60b0-43c2-8fb2-28d8192f5670), Marco Rossi (a1b2c3d4-e5f6-7890-abcd-ef1234567890), Sofia Chen (b2c3d4e5-f6a7-8901-bcde-f23456789012), Carlos Mendez (c3d4e5f6-a7b8-9012-cdef-345678901234), Emma Thompson (d4e5f6a7-b8c9-0123-def0-456789012345), James Mitchell (e5f6a7b8-c9d0-1234-ef01-567890123456)';








