-- Fix ambiguous column reference in get_recipe_feed function
-- The issue is in the subqueries where user_id is ambiguous

CREATE OR REPLACE FUNCTION public.get_recipe_feed(
  p_user_id UUID DEFAULT NULL,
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
  dietary_tags TEXT[],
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
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Also fix the search_recipes function for consistency
CREATE OR REPLACE FUNCTION public.search_recipes(
  p_query TEXT,
  p_dietary_tags TEXT[] DEFAULT NULL,
  p_style TEXT DEFAULT NULL,
  p_user_id UUID DEFAULT NULL,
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
  dietary_tags TEXT[],
  prep_time INTEGER,
  cook_time INTEGER,
  servings INTEGER,
  created_at TIMESTAMPTZ,
  author_username TEXT,
  author_display_name TEXT,
  author_avatar_url TEXT,
  likes_count BIGINT,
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
    r.prep_time,
    r.cook_time,
    r.servings,
    r.created_at,
    u.username as author_username,
    u.display_name as author_display_name,
    u.avatar_url as author_avatar_url,
    (SELECT COUNT(*)::BIGINT FROM public.likes WHERE recipe_id = r.id) as likes_count,
    CASE WHEN p_user_id IS NOT NULL THEN 
      EXISTS(SELECT 1 FROM public.likes l WHERE l.recipe_id = r.id AND l.user_id = p_user_id)
    ELSE false END as is_liked,
    CASE WHEN p_user_id IS NOT NULL THEN 
      EXISTS(SELECT 1 FROM public.saves s WHERE s.recipe_id = r.id AND s.user_id = p_user_id)
    ELSE false END as is_saved
  FROM public.recipes r
  INNER JOIN public.users u ON r.user_id = u.id
  WHERE r.is_public = true
    AND (p_query IS NULL OR (
      to_tsvector('english', r.title) @@ plainto_tsquery('english', p_query) OR
      to_tsvector('english', COALESCE(r.description, '')) @@ plainto_tsquery('english', p_query)
    ))
    AND (p_dietary_tags IS NULL OR r.dietary_tags && p_dietary_tags)
    AND (p_style IS NULL OR r.style = p_style)
  ORDER BY 
    CASE WHEN p_query IS NOT NULL THEN
      ts_rank(to_tsvector('english', r.title || ' ' || COALESCE(r.description, '')), plainto_tsquery('english', p_query))
    ELSE 0 END DESC,
    r.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

COMMENT ON FUNCTION public.get_recipe_feed IS 'Get paginated recipe feed with engagement counts (fixed ambiguous column reference)';
COMMENT ON FUNCTION public.search_recipes IS 'Full-text search recipes with filters (fixed ambiguous column reference)';
