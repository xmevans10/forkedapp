-- Fix function overloading issue by dropping all versions and recreating with unique names
-- Drop all existing get_recipe_feed functions
DROP FUNCTION IF EXISTS get_recipe_feed(INTEGER, INTEGER, UUID);
DROP FUNCTION IF EXISTS get_recipe_feed(UUID, INTEGER, INTEGER);
DROP FUNCTION IF EXISTS get_recipe_feed(p_limit INTEGER, p_offset INTEGER, p_user_id UUID);
DROP FUNCTION IF EXISTS get_recipe_feed(p_user_id UUID, p_limit INTEGER, p_offset INTEGER);

-- Recreate get_recipe_feed function with consistent parameter order
CREATE OR REPLACE FUNCTION get_recipe_feed(
  p_limit INTEGER DEFAULT 20,
  p_offset INTEGER DEFAULT 0,
  p_user_id UUID DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  user_id UUID,
  title TEXT,
  description TEXT,
  prompt TEXT,
  image_url TEXT,
  style TEXT,
  dietary_tags TEXT[],
  difficulty TEXT,
  prep_time INTEGER,
  cook_time INTEGER,
  servings INTEGER,
  created_at TIMESTAMPTZ,
  author_username TEXT,
  author_display_name TEXT,
  author_avatar_url TEXT,
  likes_count BIGINT,
  remixes_count BIGINT,
  is_liked BOOLEAN,
  is_saved BOOLEAN
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    r.id,
    r.user_id,
    r.title,
    r.description,
    r.prompt,
    r.image_url,
    r.style,
    r.dietary_tags,
    r.difficulty,
    r.prep_time,
    r.cook_time,
    r.servings,
    r.created_at,
    u.username as author_username,
    u.display_name as author_display_name,
    u.avatar_url as author_avatar_url,
    (SELECT COUNT(*)::BIGINT FROM public.likes WHERE recipe_id = r.id) as likes_count,
    (SELECT COUNT(*)::BIGINT FROM public.remixes WHERE original_recipe_id = r.id) as remixes_count,
    CASE WHEN p_user_id IS NOT NULL THEN 
      EXISTS(SELECT 1 FROM public.likes l WHERE l.recipe_id = r.id AND l.user_id = p_user_id)
    ELSE false END as is_liked,
    CASE WHEN p_user_id IS NOT NULL THEN 
      EXISTS(SELECT 1 FROM public.saves s WHERE s.recipe_id = r.id AND s.user_id = p_user_id)
    ELSE false END as is_saved
  FROM public.recipes r
  INNER JOIN public.users u ON r.user_id = u.id
  WHERE r.is_public = true
  ORDER BY r.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$ LANGUAGE plpgsql;

