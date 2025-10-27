-- Fix search_recipes function overloading and enhance search capabilities
-- This migration resolves PGRST203 errors by creating a single canonical function
-- and adds ingredient/step searching for better discoverability

-- Drop all existing search_recipes function signatures to eliminate ambiguity
DROP FUNCTION IF EXISTS public.search_recipes(TEXT, TEXT[], TEXT, UUID, INTEGER, INTEGER);
DROP FUNCTION IF EXISTS public.search_recipes(TEXT, TEXT[], TEXT, INTEGER, INTEGER, UUID);
DROP FUNCTION IF EXISTS public.search_recipes(TEXT, TEXT[], TEXT, UUID, INTEGER, INTEGER, TEXT);
DROP FUNCTION IF EXISTS public.search_recipes(TEXT, TEXT[], TEXT, TEXT, UUID, INTEGER, INTEGER);

-- Create single, canonical version of search_recipes with enhanced search
CREATE OR REPLACE FUNCTION public.search_recipes(
  p_query TEXT DEFAULT NULL,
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
  difficulty VARCHAR(20),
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
) 
LANGUAGE plpgsql
SECURITY DEFINER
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
    r.dietary_tags,
    r.difficulty,
    r.prep_time,
    r.cook_time,
    r.servings,
    r.created_at,
    u.username as author_username,
    u.display_name as author_display_name,
    u.avatar_url as author_avatar_url,
    COALESCE(l.likes_count, 0) as likes_count,
    COALESCE(ul.is_liked, FALSE) as is_liked,
    COALESCE(sr.is_saved, FALSE) as is_saved
  FROM recipes r
  INNER JOIN users u ON r.user_id = u.id
  LEFT JOIN LATERAL (
    SELECT COUNT(*)::BIGINT as likes_count
    FROM likes
    WHERE recipe_id = r.id
  ) l ON TRUE
  LEFT JOIN LATERAL (
    SELECT TRUE as is_liked
    FROM likes
    WHERE recipe_id = r.id AND likes.user_id = p_user_id
  ) ul ON TRUE
  LEFT JOIN LATERAL (
    SELECT TRUE as is_saved
    FROM saves
    WHERE recipe_id = r.id AND saves.user_id = p_user_id
  ) sr ON TRUE
  WHERE 
    r.is_public = true
    AND (p_query IS NULL OR (
      -- Enhanced search across title, description, ingredients, and steps
      -- with weighted relevance scoring
      (
        setweight(to_tsvector('english', COALESCE(r.title, '')), 'A') ||
        setweight(to_tsvector('english', COALESCE(r.description, '')), 'B') ||
        setweight(to_tsvector('english', COALESCE(r.ingredients::text, '')), 'C') ||
        setweight(to_tsvector('english', COALESCE(r.steps::text, '')), 'D')
      ) @@ plainto_tsquery('english', p_query)
    ))
    AND (p_dietary_tags IS NULL OR r.dietary_tags && p_dietary_tags)
    AND (p_style IS NULL OR r.style = p_style)
  ORDER BY 
    -- Relevance score (if query provided) with weighted ranking
    CASE 
      WHEN p_query IS NOT NULL THEN 
        ts_rank(
          setweight(to_tsvector('english', COALESCE(r.title, '')), 'A') ||
          setweight(to_tsvector('english', COALESCE(r.description, '')), 'B') ||
          setweight(to_tsvector('english', COALESCE(r.ingredients::text, '')), 'C') ||
          setweight(to_tsvector('english', COALESCE(r.steps::text, '')), 'D'),
          plainto_tsquery('english', p_query)
        )
      ELSE 0
    END DESC,
    -- Then by popularity
    l.likes_count DESC,
    -- Then by recency
    r.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$;

-- Add GIN indexes for JSONB text search if they don't exist
CREATE INDEX IF NOT EXISTS recipes_ingredients_search_idx 
  ON recipes USING GIN(to_tsvector('english', ingredients::text));

CREATE INDEX IF NOT EXISTS recipes_steps_search_idx 
  ON recipes USING GIN(to_tsvector('english', steps::text));

-- Add comment for documentation
COMMENT ON FUNCTION public.search_recipes IS 'Enhanced full-text search recipes with ingredient/step search - canonical version';

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.search_recipes TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_recipes TO anon;
