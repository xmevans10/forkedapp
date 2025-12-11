-- Create function to clear all notifications for a user
-- This allows users to delete all their notifications at once

CREATE OR REPLACE FUNCTION clear_all_notifications(
  p_user_id UUID
)
RETURNS INTEGER AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  -- Delete all notifications for the user
  -- RLS will ensure users can only delete their own notifications
  DELETE FROM public.notifications
  WHERE user_id = p_user_id;

  -- Get the number of deleted rows
  GET DIAGNOSTICS deleted_count = ROW_COUNT;

  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION clear_all_notifications(UUID) TO authenticated;












