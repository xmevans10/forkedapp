-- Fix ambiguous user_id reference in search_recipes function
-- The issue is that user_id appears in multiple contexts and needs full qualification

DROP FUNCTION IF EXISTS public.search_recipes(TEXT, TEXT[], TEXT, UUID, INTEGER, INTEGER);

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
      EXISTS(SELECT 1 FROM public.likes likes_check 
             WHERE likes_check.recipe_id = r.id 
             AND likes_check.user_id = p_user_id)
    ELSE false END as is_liked,
    CASE WHEN p_user_id IS NOT NULL THEN 
      EXISTS(SELECT 1 FROM public.saves saves_check 
             WHERE saves_check.recipe_id = r.id 
             AND saves_check.user_id = p_user_id)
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

COMMENT ON FUNCTION public.search_recipes IS 'Full-text search recipes with filters (fixed ambiguity)';

