-- Enable Row Level Security on notifications table
-- Migration: 036_enable_notifications_rls.sql

-- Enable RLS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- SELECT: Users can view their own notifications
CREATE POLICY "users_can_select_own_notifications"
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- UPDATE: Users can update their own notifications
CREATE POLICY "users_can_update_own_notifications"
  ON public.notifications
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- DELETE: Users can delete their own notifications
CREATE POLICY "users_can_delete_own_notifications"
  ON public.notifications
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- INSERT: System can create notifications
-- Note: This allows system/triggers to insert, but ideally should validate user_id
CREATE POLICY "system_can_insert_notifications"
  ON public.notifications
  FOR INSERT
  WITH CHECK (true);










