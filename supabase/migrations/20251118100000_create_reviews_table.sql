-- Create reviews table for recipe ratings and feedback
-- Users can rate recipes after cooking them, providing star ratings, difficulty assessment, and written feedback

CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipe_id UUID NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  rating NUMERIC(3,1) NOT NULL CHECK (rating >= 0 AND rating <= 5),
  difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  comment_text TEXT NOT NULL CHECK (char_length(comment_text) <= 3000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- One review per user per recipe
  UNIQUE(user_id, recipe_id)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_reviews_recipe_id ON public.reviews(recipe_id);
CREATE INDEX IF NOT EXISTS idx_reviews_user_id ON public.reviews(user_id);
CREATE INDEX IF NOT EXISTS idx_reviews_rating ON public.reviews(rating DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_created_at ON public.reviews(created_at DESC);

-- Enable Row Level Security
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

-- RLS Policies

-- Anyone can read reviews on public recipes
CREATE POLICY "Anyone can read reviews"
  ON public.reviews
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.recipes
      WHERE recipes.id = reviews.recipe_id
      AND recipes.is_public = true
    )
  );

-- Authenticated users can create reviews
CREATE POLICY "Authenticated users can create reviews"
  ON public.reviews
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.recipes
      WHERE recipes.id = reviews.recipe_id
    )
  );

-- Users can update their own reviews
CREATE POLICY "Users can update own reviews"
  ON public.reviews
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Users can delete their own reviews
CREATE POLICY "Users can delete own reviews"
  ON public.reviews
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Function to get review summary for a recipe
CREATE OR REPLACE FUNCTION public.get_recipe_reviews_summary(p_recipe_id UUID)
RETURNS TABLE (
  total_reviews BIGINT,
  average_rating NUMERIC
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    COUNT(*)::BIGINT as total_reviews,
    ROUND(AVG(rating)::NUMERIC, 1) as average_rating
  FROM public.reviews
  WHERE recipe_id = p_recipe_id;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Function to get reviews for a recipe with user info
CREATE OR REPLACE FUNCTION public.get_recipe_reviews(
  p_recipe_id UUID,
  p_limit INTEGER DEFAULT 20,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  recipe_id UUID,
  user_id UUID,
  rating NUMERIC,
  difficulty TEXT,
  comment_text TEXT,
  created_at TIMESTAMPTZ,
  author_username TEXT,
  author_display_name TEXT,
  author_avatar_url TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    r.id,
    r.recipe_id,
    r.user_id,
    r.rating,
    r.difficulty,
    r.comment_text,
    r.created_at,
    u.username as author_username,
    u.display_name as author_display_name,
    u.avatar_url as author_avatar_url
  FROM public.reviews r
  INNER JOIN public.users u ON r.user_id = u.id
  WHERE r.recipe_id = p_recipe_id
  ORDER BY r.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Trigger to update updated_at timestamp
CREATE TRIGGER update_reviews_updated_at
  BEFORE UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Add comments
COMMENT ON TABLE public.reviews IS 'User reviews and ratings for recipes';
COMMENT ON COLUMN public.reviews.rating IS 'Star rating from 0.0 to 5.0';
COMMENT ON COLUMN public.reviews.difficulty IS 'User-perceived difficulty: easy, medium, hard';
COMMENT ON COLUMN public.reviews.comment_text IS 'Written feedback, max 3000 characters';
COMMENT ON FUNCTION public.get_recipe_reviews_summary IS 'Get total reviews and average rating for a recipe';
COMMENT ON FUNCTION public.get_recipe_reviews IS 'Get paginated reviews for a recipe with user info';


