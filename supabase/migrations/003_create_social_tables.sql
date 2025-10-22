-- Create social interaction tables
-- likes, saves, follows, remixes

-- Likes table
CREATE TABLE IF NOT EXISTS public.likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  recipe_id UUID NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(user_id, recipe_id)
);

CREATE INDEX IF NOT EXISTS likes_user_id_idx ON public.likes(user_id);
CREATE INDEX IF NOT EXISTS likes_recipe_id_idx ON public.likes(recipe_id);
CREATE INDEX IF NOT EXISTS likes_created_at_idx ON public.likes(created_at DESC);

-- Saves/Bookmarks table
CREATE TABLE IF NOT EXISTS public.saves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  recipe_id UUID NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(user_id, recipe_id)
);

CREATE INDEX IF NOT EXISTS saves_user_id_idx ON public.saves(user_id);
CREATE INDEX IF NOT EXISTS saves_recipe_id_idx ON public.saves(recipe_id);
CREATE INDEX IF NOT EXISTS saves_created_at_idx ON public.saves(created_at DESC);

-- Follows table
CREATE TABLE IF NOT EXISTS public.follows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  following_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(follower_id, following_id),
  CHECK (follower_id != following_id)
);

CREATE INDEX IF NOT EXISTS follows_follower_id_idx ON public.follows(follower_id);
CREATE INDEX IF NOT EXISTS follows_following_id_idx ON public.follows(following_id);
CREATE INDEX IF NOT EXISTS follows_created_at_idx ON public.follows(created_at DESC);

-- Remixes table (tracks recipe remixes/forks)
CREATE TABLE IF NOT EXISTS public.remixes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  original_recipe_id UUID NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  remixed_recipe_id UUID NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(original_recipe_id, remixed_recipe_id),
  CHECK (original_recipe_id != remixed_recipe_id)
);

CREATE INDEX IF NOT EXISTS remixes_original_recipe_id_idx ON public.remixes(original_recipe_id);
CREATE INDEX IF NOT EXISTS remixes_remixed_recipe_id_idx ON public.remixes(remixed_recipe_id);
CREATE INDEX IF NOT EXISTS remixes_created_at_idx ON public.remixes(created_at DESC);

-- Enable Row Level Security on all tables
ALTER TABLE public.likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.remixes ENABLE ROW LEVEL SECURITY;

-- RLS Policies for likes
CREATE POLICY "Likes are viewable by everyone"
  ON public.likes FOR SELECT USING (true);

CREATE POLICY "Users can create their own likes"
  ON public.likes FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own likes"
  ON public.likes FOR DELETE USING (auth.uid() = user_id);

-- RLS Policies for saves
CREATE POLICY "Users can view their own saves"
  ON public.saves FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own saves"
  ON public.saves FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own saves"
  ON public.saves FOR DELETE USING (auth.uid() = user_id);

-- RLS Policies for follows
CREATE POLICY "Follows are viewable by everyone"
  ON public.follows FOR SELECT USING (true);

CREATE POLICY "Users can create their own follows"
  ON public.follows FOR INSERT WITH CHECK (auth.uid() = follower_id);

CREATE POLICY "Users can delete their own follows"
  ON public.follows FOR DELETE USING (auth.uid() = follower_id);

-- RLS Policies for remixes
CREATE POLICY "Remixes are viewable by everyone"
  ON public.remixes FOR SELECT USING (true);

CREATE POLICY "Users can create remixes of their own recipes"
  ON public.remixes FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.recipes
      WHERE id = remixed_recipe_id AND user_id = auth.uid()
    )
  );

COMMENT ON TABLE public.likes IS 'Recipe likes from users';
COMMENT ON TABLE public.saves IS 'Saved/bookmarked recipes by users';
COMMENT ON TABLE public.follows IS 'User follow relationships';
COMMENT ON TABLE public.remixes IS 'Tracks which recipes are remixed from others';

