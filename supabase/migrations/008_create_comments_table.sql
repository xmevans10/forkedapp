-- Create comments table for recipe discussions
-- Users can comment on recipes for engagement and feedback

CREATE TABLE IF NOT EXISTS public.comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipe_id UUID NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  comment_text TEXT NOT NULL CHECK (char_length(comment_text) > 0 AND char_length(comment_text) <= 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create indexes for performance
CREATE INDEX idx_comments_recipe_id ON public.comments(recipe_id);
CREATE INDEX idx_comments_user_id ON public.comments(user_id);
CREATE INDEX idx_comments_created_at ON public.comments(created_at DESC);

-- Enable Row Level Security
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;

-- RLS Policies

-- Anyone can read comments on public recipes
CREATE POLICY "Anyone can read comments"
  ON public.comments
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.recipes 
      WHERE recipes.id = comments.recipe_id 
      AND recipes.is_public = true
    )
  );

-- Authenticated users can insert comments
CREATE POLICY "Authenticated users can create comments"
  ON public.comments
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can delete their own comments
CREATE POLICY "Users can delete own comments"
  ON public.comments
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Function to get comment count for a recipe
CREATE OR REPLACE FUNCTION public.get_recipe_comment_count(p_recipe_id UUID)
RETURNS BIGINT AS $$
BEGIN
  RETURN (
    SELECT COUNT(*)::BIGINT 
    FROM public.comments 
    WHERE recipe_id = p_recipe_id
  );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Function to get comments for a recipe with user info
CREATE OR REPLACE FUNCTION public.get_recipe_comments(
  p_recipe_id UUID,
  p_limit INTEGER DEFAULT 20,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  recipe_id UUID,
  user_id UUID,
  comment_text TEXT,
  created_at TIMESTAMPTZ,
  author_username TEXT,
  author_display_name TEXT,
  author_avatar_url TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    c.id,
    c.recipe_id,
    c.user_id,
    c.comment_text,
    c.created_at,
    u.username as author_username,
    u.display_name as author_display_name,
    u.avatar_url as author_avatar_url
  FROM public.comments c
  INNER JOIN public.users u ON c.user_id = u.id
  WHERE c.recipe_id = p_recipe_id
  ORDER BY c.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

COMMENT ON TABLE public.comments IS 'User comments on recipes';
COMMENT ON FUNCTION public.get_recipe_comment_count IS 'Get total comment count for a recipe';
COMMENT ON FUNCTION public.get_recipe_comments IS 'Get paginated comments for a recipe with user info';

