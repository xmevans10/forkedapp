-- Add get_liked_recipes RPC function (alias for get_user_liked_recipes)
-- This matches the function name expected by the application code
-- Migration: 20250114000001_add_get_liked_recipes_rpc.sql

CREATE OR REPLACE FUNCTION public.get_liked_recipes(
  p_user_id UUID,
  p_limit INTEGER DEFAULT 20,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  user_id UUID,
  title TEXT,
  description TEXT,
  prompt TEXT,
  image_url TEXT,
  style TEXT,
  difficulty VARCHAR,
  dietary_tags TEXT[],
  prep_time INTEGER,
  cook_time INTEGER,
  servings INTEGER,
  meal_type TEXT,
  spice_level TEXT,
  course_type TEXT,
  custom_tags TEXT[],
  is_public BOOLEAN,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  author_username TEXT,
  author_display_name TEXT,
  author_avatar_url TEXT,
  likes_count BIGINT,
  remixes_count BIGINT,
  is_liked BOOLEAN,
  is_saved BOOLEAN,
  liked_at TIMESTAMPTZ
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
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
    r.difficulty,
    r.dietary_tags,
    r.prep_time,
    r.cook_time,
    r.servings,
    r.meal_type,
    r.spice_level,
    r.course_type,
    r.custom_tags,
    r.is_public,
    r.created_at,
    r.updated_at,
    u.username as author_username,
    u.display_name as author_display_name,
    u.avatar_url as author_avatar_url,
    (SELECT COUNT(*)::BIGINT FROM public.likes WHERE recipe_id = r.id) as likes_count,
    (SELECT COUNT(*)::BIGINT FROM public.remixes WHERE original_recipe_id = r.id) as remixes_count,
    EXISTS(SELECT 1 FROM public.likes l WHERE l.recipe_id = r.id AND l.user_id = p_user_id) as is_liked,
    EXISTS(SELECT 1 FROM public.saves s WHERE s.recipe_id = r.id AND s.user_id = p_user_id) as is_saved,
    l.created_at as liked_at
  FROM public.likes l
  INNER JOIN public.recipes r ON r.id = l.recipe_id
  INNER JOIN public.users u ON r.user_id = u.id
  WHERE l.user_id = p_user_id
    AND r.is_public = true
  ORDER BY l.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.get_liked_recipes(UUID, INTEGER, INTEGER) TO authenticated;

-- Add comment
COMMENT ON FUNCTION public.get_liked_recipes(UUID, INTEGER, INTEGER) IS 'Get user liked recipes ordered by when they were liked (most recent first)';
