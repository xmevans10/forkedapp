-- Create recipes table
-- Stores all recipe data including AI-generated content

CREATE TABLE IF NOT EXISTS public.recipes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  prompt TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  ingredients JSONB DEFAULT '[]'::jsonb,
  steps JSONB DEFAULT '[]'::jsonb,
  style TEXT,
  dietary_tags TEXT[] DEFAULT ARRAY[]::TEXT[],
  prep_time INTEGER,
  cook_time INTEGER,
  servings INTEGER,
  is_public BOOLEAN DEFAULT true NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS recipes_user_id_idx ON public.recipes(user_id);
CREATE INDEX IF NOT EXISTS recipes_created_at_idx ON public.recipes(created_at DESC);
CREATE INDEX IF NOT EXISTS recipes_style_idx ON public.recipes(style);
CREATE INDEX IF NOT EXISTS recipes_is_public_idx ON public.recipes(is_public) WHERE is_public = true;
CREATE INDEX IF NOT EXISTS recipes_dietary_tags_idx ON public.recipes USING GIN(dietary_tags);

-- Full-text search index
CREATE INDEX IF NOT EXISTS recipes_title_search_idx ON public.recipes USING GIN(to_tsvector('english', title));
CREATE INDEX IF NOT EXISTS recipes_description_search_idx ON public.recipes USING GIN(to_tsvector('english', COALESCE(description, '')));

-- Enable Row Level Security
ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;

-- RLS Policies for recipes table
-- Anyone can view public recipes
CREATE POLICY "Public recipes are viewable by everyone"
  ON public.recipes
  FOR SELECT
  USING (is_public = true);

-- Users can view their own recipes (including private ones)
CREATE POLICY "Users can view own recipes"
  ON public.recipes
  FOR SELECT
  USING (auth.uid() = user_id);

-- Authenticated users can create recipes
CREATE POLICY "Authenticated users can create recipes"
  ON public.recipes
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own recipes
CREATE POLICY "Users can update own recipes"
  ON public.recipes
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Users can delete their own recipes
CREATE POLICY "Users can delete own recipes"
  ON public.recipes
  FOR DELETE
  USING (auth.uid() = user_id);

-- Trigger to auto-update updated_at
CREATE TRIGGER update_recipes_updated_at
  BEFORE UPDATE ON public.recipes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

COMMENT ON TABLE public.recipes IS 'All recipes created by users';
COMMENT ON COLUMN public.recipes.prompt IS 'Original AI prompt used to generate the recipe';
COMMENT ON COLUMN public.recipes.ingredients IS 'JSON array of ingredients with quantities';
COMMENT ON COLUMN public.recipes.steps IS 'JSON array of cooking steps';
COMMENT ON COLUMN public.recipes.style IS 'Cuisine or recipe style (e.g., Italian, Asian, etc.)';
COMMENT ON COLUMN public.recipes.dietary_tags IS 'Array of dietary restrictions/preferences (vegan, gluten-free, etc.)';
COMMENT ON COLUMN public.recipes.is_public IS 'Whether the recipe is publicly visible';

