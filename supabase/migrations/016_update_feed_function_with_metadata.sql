-- Update get_recipe_feed to include new metadata fields
-- This migration adds caption, meal_type, spice_level, course_type, and custom_tags
-- to the get_recipe_feed function so bot-generated recipes display all metadata

DROP FUNCTION IF EXISTS get_recipe_feed(INTEGER, INTEGER, UUID);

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
  caption TEXT,
  image_url TEXT,
  style TEXT,
  dietary_tags TEXT[],
  difficulty TEXT,
  prep_time INTEGER,
  cook_time INTEGER,
  servings INTEGER,
  meal_type TEXT,
  spice_level TEXT,
  course_type TEXT,
  custom_tags TEXT[],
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
    r.caption,
    r.image_url,
    r.style,
    r.dietary_tags,
    r.difficulty,
    r.prep_time,
    r.cook_time,
    r.servings,
    r.meal_type,
    r.spice_level,
    r.course_type,
    r.custom_tags,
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
  JOIN public.users u ON r.user_id = u.id
  WHERE r.is_public = true
  ORDER BY r.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Add comment for documentation
COMMENT ON FUNCTION get_recipe_feed IS 'Get paginated recipe feed with engagement counts and new metadata fields (caption, meal_type, spice_level, course_type, custom_tags)';
