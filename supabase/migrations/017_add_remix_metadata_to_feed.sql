-- Add remix metadata to get_recipe_feed function
-- This migration updates the feed function to include remix information

-- Drop and recreate the get_recipe_feed function with remix metadata
DROP FUNCTION IF EXISTS get_recipe_feed(UUID, INTEGER, INTEGER);

CREATE OR REPLACE FUNCTION get_recipe_feed(
  user_id UUID DEFAULT NULL,
  limit_count INTEGER DEFAULT 20,
  offset_count INTEGER DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  user_id UUID,
  title TEXT,
  description TEXT,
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
  is_saved BOOLEAN,
  remixed_from_id UUID,
  remixed_from_title TEXT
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
    r.difficulty,
    r.prep_time,
    r.cook_time,
    r.servings,
    r.created_at,
    u.username as author_username,
    u.display_name as author_display_name,
    u.avatar_url as author_avatar_url,
    COALESCE(like_counts.likes_count, 0) as likes_count,
    COALESCE(remix_counts.remixes_count, 0) as remixes_count,
    CASE WHEN user_likes.recipe_id IS NOT NULL THEN true ELSE false END as is_liked,
    CASE WHEN user_saves.recipe_id IS NOT NULL THEN true ELSE false END as is_saved,
    remix_info.original_recipe_id as remixed_from_id,
    original_recipe.title as remixed_from_title
  FROM recipes r
  JOIN users u ON r.user_id = u.id
  LEFT JOIN (
    SELECT recipe_id, COUNT(*) as likes_count
    FROM likes
    GROUP BY recipe_id
  ) like_counts ON r.id = like_counts.recipe_id
  LEFT JOIN (
    SELECT original_recipe_id, COUNT(*) as remixes_count
    FROM remixes
    GROUP BY original_recipe_id
  ) remix_counts ON r.id = remix_counts.original_recipe_id
  LEFT JOIN (
    SELECT recipe_id
    FROM likes
    WHERE user_id = get_recipe_feed.user_id
  ) user_likes ON r.id = user_likes.recipe_id
  LEFT JOIN (
    SELECT recipe_id
    FROM saves
    WHERE user_id = get_recipe_feed.user_id
  ) user_saves ON r.id = user_saves.recipe_id
  LEFT JOIN (
    SELECT remixed_recipe_id, original_recipe_id
    FROM remixes
  ) remix_info ON r.id = remix_info.remixed_recipe_id
  LEFT JOIN recipes original_recipe ON remix_info.original_recipe_id = original_recipe.id
  WHERE r.is_public = true
  ORDER BY r.created_at DESC
  LIMIT limit_count
  OFFSET offset_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
