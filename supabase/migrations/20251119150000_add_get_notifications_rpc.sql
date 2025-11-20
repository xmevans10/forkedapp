-- Create function to get notifications with actor and recipe info
-- This ensures the function exists even if previous migrations were skipped or inconsistent

CREATE OR REPLACE FUNCTION get_notifications(
  p_user_id UUID,
  p_limit INTEGER DEFAULT 20,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  user_id UUID,
  actor_id UUID,
  type TEXT,
  recipe_id UUID,
  is_read BOOLEAN,
  created_at TIMESTAMPTZ,
  actor_username TEXT,
  actor_display_name TEXT,
  actor_avatar_url TEXT,
  recipe_title TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    n.id,
    n.user_id,
    n.actor_id,
    n.type,
    n.recipe_id,
    n.is_read,
    n.created_at,
    u.username as actor_username,
    u.display_name as actor_display_name,
    u.avatar_url as actor_avatar_url,
    r.title as recipe_title
  FROM public.notifications n
  LEFT JOIN public.users u ON n.actor_id = u.id
  LEFT JOIN public.recipes r ON n.recipe_id = r.id
  WHERE n.user_id = p_user_id
  ORDER BY n.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION get_notifications(UUID, INTEGER, INTEGER) TO authenticated;
