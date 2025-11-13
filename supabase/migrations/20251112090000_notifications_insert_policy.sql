-- Fix notifications RLS insert policy for likes
-- Migration: 20251112090000_notifications_insert_policy.sql

-- Ensure RLS is enabled (idempotent)
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Remove broad insert policies if present
DROP POLICY IF EXISTS "System can create notifications" ON public.notifications;
DROP POLICY IF EXISTS "system_can_insert_notifications" ON public.notifications;
DROP POLICY IF EXISTS "users_can_insert_notifications_when_actor" ON public.notifications;

-- Allow authenticated users to insert notifications (application logic controls actor_id validation)
CREATE POLICY "authenticated_users_can_insert_notifications"
  ON public.notifications
  FOR INSERT
  TO authenticated
  WITH CHECK (true);
