-- Security hardening for RLS and storage policies
-- 2026-02-07

-- ============================================
-- Notifications: prevent direct client inserts
-- ============================================
DROP POLICY IF EXISTS "authenticated_users_can_insert_notifications" ON public.notifications;

CREATE POLICY "Service role can insert notifications"
  ON public.notifications
  FOR INSERT
  WITH CHECK ((auth.jwt() ->> 'role'::text) = 'service_role'::text);

-- ============================================
-- Comment mentions: only comment author can insert
-- ============================================
DROP POLICY IF EXISTS "System can create mentions" ON public.comment_mentions;

CREATE POLICY "Users can create mentions for own comments"
  ON public.comment_mentions
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.comments c
      WHERE c.id = comment_id
        AND c.user_id = auth.uid()
    )
  );

-- ============================================
-- Recipe generations: restrict inserts to service role
-- ============================================
DROP POLICY IF EXISTS "System can insert recipe generations" ON public.recipe_generations;

CREATE POLICY "Service role can insert recipe generations"
  ON public.recipe_generations
  FOR INSERT
  WITH CHECK ((auth.jwt() ->> 'role'::text) = 'service_role'::text);

-- ============================================
-- Bot generation log: add WITH CHECK guard
-- ============================================
DROP POLICY IF EXISTS "Bots can manage own generation logs" ON public.bot_generation_log;

CREATE POLICY "Bots can manage own generation logs"
  ON public.bot_generation_log
  FOR ALL
  USING (
    user_id = ANY (
      ARRAY[
        'facbfa0d-60b0-43c2-8fb2-28d8192f5670'::uuid,
        'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid,
        'b2c3d4e5-f6a7-8901-bcde-f23456789012'::uuid,
        'c3d4e5f6-a7b8-9012-cdef-345678901234'::uuid,
        'd4e5f6a7-b8c9-0123-def0-456789012345'::uuid,
        'e5f6a7b8-c9d0-1234-ef01-567890123456'::uuid
      ]
    )
  )
  WITH CHECK (
    user_id = ANY (
      ARRAY[
        'facbfa0d-60b0-43c2-8fb2-28d8192f5670'::uuid,
        'a1b2c3d4-e5f6-7890-abcd-ef1234567890'::uuid,
        'b2c3d4e5-f6a7-8901-bcde-f23456789012'::uuid,
        'c3d4e5f6-a7b8-9012-cdef-345678901234'::uuid,
        'd4e5f6a7-b8c9-0123-def0-456789012345'::uuid,
        'e5f6a7b8-c9d0-1234-ef01-567890123456'::uuid
      ]
    )
  );

-- ============================================
-- Storage: avatars must be user-scoped paths
-- ============================================
DROP POLICY IF EXISTS "Authenticated users can upload avatars" ON storage.objects;

CREATE POLICY "Authenticated users can upload avatars"
  ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'avatars'::text
    AND auth.role() = 'authenticated'::text
    AND (storage.foldername(name))[1] = (auth.uid())::text
  );
