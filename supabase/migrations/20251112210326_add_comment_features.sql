-- Add comment threading, likes, and mentions features
-- This migration adds:
-- 1. Parent comment ID for threaded comments/replies
-- 2. Comment likes table
-- 3. Comment mentions table for tracking tagged users

-- Add parent_comment_id column to comments table for threading/replies
ALTER TABLE public.comments ADD COLUMN IF NOT EXISTS parent_comment_id UUID REFERENCES public.comments(id) ON DELETE CASCADE;

-- Create index on parent_comment_id for efficient reply fetching
CREATE INDEX IF NOT EXISTS idx_comments_parent_comment_id ON public.comments(parent_comment_id);

-- Create comment_likes table (similar to recipe likes)
CREATE TABLE IF NOT EXISTS public.comment_likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  comment_id UUID NOT NULL REFERENCES public.comments(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(comment_id, user_id)
);

-- Create indexes for comment_likes
CREATE INDEX IF NOT EXISTS idx_comment_likes_comment_id ON public.comment_likes(comment_id);
CREATE INDEX IF NOT EXISTS idx_comment_likes_user_id ON public.comment_likes(user_id);
CREATE INDEX IF NOT EXISTS idx_comment_likes_created_at ON public.comment_likes(created_at DESC);

-- Create comment_mentions table for tracking tagged users
CREATE TABLE IF NOT EXISTS public.comment_mentions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  comment_id UUID NOT NULL REFERENCES public.comments(id) ON DELETE CASCADE,
  mentioned_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(comment_id, mentioned_user_id)
);

-- Create indexes for comment_mentions
CREATE INDEX IF NOT EXISTS idx_comment_mentions_comment_id ON public.comment_mentions(comment_id);
CREATE INDEX IF NOT EXISTS idx_comment_mentions_mentioned_user_id ON public.comment_mentions(mentioned_user_id);
CREATE INDEX IF NOT EXISTS idx_comment_mentions_created_at ON public.comment_mentions(created_at DESC);

-- Enable Row Level Security on new tables
ALTER TABLE public.comment_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comment_mentions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for comment_likes
CREATE POLICY "Comment likes are viewable by everyone"
  ON public.comment_likes FOR SELECT USING (true);

CREATE POLICY "Users can like comments"
  ON public.comment_likes FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can unlike their own likes"
  ON public.comment_likes FOR DELETE USING (auth.uid() = user_id);

-- RLS Policies for comment_mentions
CREATE POLICY "Comment mentions are viewable by everyone"
  ON public.comment_mentions FOR SELECT USING (true);

CREATE POLICY "System can create mentions"
  ON public.comment_mentions FOR INSERT WITH CHECK (true);

-- Function to get all comments for a recipe (including replies) in a single query
CREATE OR REPLACE FUNCTION public.get_recipe_comments_tree(
  p_recipe_id UUID,
  p_limit INTEGER DEFAULT 50,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  recipe_id UUID,
  user_id UUID,
  parent_comment_id UUID,
  comment_text TEXT,
  created_at TIMESTAMPTZ,
  author_username TEXT,
  author_display_name TEXT,
  author_avatar_url TEXT,
  likes_count BIGINT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    c.id,
    c.recipe_id,
    c.user_id,
    c.parent_comment_id,
    c.comment_text,
    c.created_at,
    u.username as author_username,
    u.display_name as author_display_name,
    u.avatar_url as author_avatar_url,
    COALESCE(cl.likes_count, 0) as likes_count
  FROM public.comments c
  INNER JOIN public.users u ON c.user_id = u.id
  LEFT JOIN LATERAL (
    SELECT COUNT(*)::BIGINT as likes_count
    FROM public.comment_likes
    WHERE comment_id = c.id
  ) cl ON TRUE
  WHERE c.recipe_id = p_recipe_id
  ORDER BY c.created_at ASC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Update get_recipe_comments function to include nested replies and like counts (for backward compatibility)
CREATE OR REPLACE FUNCTION public.get_recipe_comments(
  p_recipe_id UUID,
  p_limit INTEGER DEFAULT 20,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  recipe_id UUID,
  user_id UUID,
  parent_comment_id UUID,
  comment_text TEXT,
  created_at TIMESTAMPTZ,
  author_username TEXT,
  author_display_name TEXT,
  author_avatar_url TEXT,
  likes_count BIGINT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    c.id,
    c.recipe_id,
    c.user_id,
    c.parent_comment_id,
    c.comment_text,
    c.created_at,
    u.username as author_username,
    u.display_name as author_display_name,
    u.avatar_url as author_avatar_url,
    COALESCE(cl.likes_count, 0) as likes_count
  FROM public.comments c
  INNER JOIN public.users u ON c.user_id = u.id
  LEFT JOIN LATERAL (
    SELECT COUNT(*)::BIGINT as likes_count
    FROM public.comment_likes
    WHERE comment_id = c.id
  ) cl ON TRUE
  WHERE c.recipe_id = p_recipe_id AND c.parent_comment_id IS NULL
  ORDER BY c.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Function to get replies for a specific comment
CREATE OR REPLACE FUNCTION public.get_comment_replies(
  p_comment_id UUID,
  p_limit INTEGER DEFAULT 20,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  recipe_id UUID,
  user_id UUID,
  parent_comment_id UUID,
  comment_text TEXT,
  created_at TIMESTAMPTZ,
  author_username TEXT,
  author_display_name TEXT,
  author_avatar_url TEXT,
  likes_count BIGINT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    c.id,
    c.recipe_id,
    c.user_id,
    c.parent_comment_id,
    c.comment_text,
    c.created_at,
    u.username as author_username,
    u.display_name as author_display_name,
    u.avatar_url as author_avatar_url,
    COALESCE(cl.likes_count, 0) as likes_count
  FROM public.comments c
  INNER JOIN public.users u ON c.user_id = u.id
  LEFT JOIN LATERAL (
    SELECT COUNT(*)::BIGINT as likes_count
    FROM public.comment_likes
    WHERE comment_id = c.id
  ) cl ON TRUE
  WHERE c.parent_comment_id = p_comment_id
  ORDER BY c.created_at ASC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Function to get comment like count for a specific user
CREATE OR REPLACE FUNCTION public.get_comment_likes_count(p_comment_id UUID)
RETURNS BIGINT AS $$
BEGIN
  RETURN (
    SELECT COUNT(*)::BIGINT 
    FROM public.comment_likes 
    WHERE comment_id = p_comment_id
  );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Function to check if user liked a comment
CREATE OR REPLACE FUNCTION public.user_liked_comment(p_comment_id UUID, p_user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS(
    SELECT 1 
    FROM public.comment_likes 
    WHERE comment_id = p_comment_id AND user_id = p_user_id
  );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

COMMENT ON TABLE public.comment_likes IS 'Likes on individual comments';
COMMENT ON TABLE public.comment_mentions IS 'Users mentioned in comments';
COMMENT ON FUNCTION public.get_recipe_comments IS 'Get paginated top-level comments for a recipe with like counts';
COMMENT ON FUNCTION public.get_recipe_comments_tree IS 'Get all comments for a recipe (including replies) in a single query';
COMMENT ON FUNCTION public.get_comment_replies IS 'Get replies to a specific comment with like counts';
COMMENT ON FUNCTION public.get_comment_likes_count IS 'Get total likes for a comment';
COMMENT ON FUNCTION public.user_liked_comment IS 'Check if a user liked a specific comment';

