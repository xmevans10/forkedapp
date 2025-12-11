-- Fix function search_path security vulnerability
-- This migration adds SET search_path = 'public' to all functions to prevent
-- search path manipulation attacks. This is a critical security fix for
-- functions, especially those with SECURITY DEFINER privileges.

-- Fix update_subscription_updated_at trigger function
CREATE OR REPLACE FUNCTION update_subscription_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = 'public'
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Fix get_user_current_usage billing function
CREATE OR REPLACE FUNCTION get_user_current_usage(p_user_id UUID)
RETURNS TABLE (
  recipes_used INT,
  images_used INT,
  period_start TIMESTAMPTZ,
  period_end TIMESTAMPTZ
)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_period_start TIMESTAMPTZ;
  v_period_end TIMESTAMPTZ;
  v_tier TEXT;
BEGIN
  -- Get user's billing period and tier from entitlements
  SELECT current_period_start, current_period_end, tier
  INTO v_period_start, v_period_end, v_tier
  FROM user_entitlements
  WHERE user_id = p_user_id;

  -- If no entitlement record, use ISO week for free tier default
  IF v_period_start IS NULL THEN
    v_period_start := date_trunc('week', NOW());
    v_period_end := date_trunc('week', NOW()) + INTERVAL '7 days';
    v_tier := 'free';
  -- Override billing periods for free tier to use ISO week
  ELSIF v_tier = 'free' THEN
    v_period_start := date_trunc('week', NOW());
    v_period_end := date_trunc('week', NOW()) + INTERVAL '7 days';
  END IF;

  RETURN QUERY
  SELECT
    COALESCE(SUM(CASE WHEN event_type = 'recipe_generated' THEN 1 ELSE 0 END)::INT, 0) AS recipes_used,
    COALESCE(SUM(CASE WHEN event_type = 'image_generated' THEN 1 ELSE 0 END)::INT, 0) AS images_used,
    v_period_start AS period_start,
    v_period_end AS period_end
  FROM usage_logs
  WHERE user_id = p_user_id
    AND created_at >= v_period_start
    AND created_at < v_period_end;
END;
$$;

-- Fix can_user_generate_recipe quota check function
CREATE OR REPLACE FUNCTION can_user_generate_recipe(p_user_id UUID)
RETURNS TABLE (
  allowed BOOLEAN,
  reason TEXT,
  recipes_used INT,
  recipes_quota INT,
  images_used INT,
  images_quota INT
)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_entitlement RECORD;
  v_usage RECORD;
BEGIN
  -- Get entitlements
  SELECT * INTO v_entitlement
  FROM user_entitlements
  WHERE user_id = p_user_id;

  -- If no entitlement, create default free tier
  IF NOT FOUND THEN
    INSERT INTO user_entitlements (user_id, tier, recipes_quota, images_quota, current_period_start, current_period_end)
    VALUES (
      p_user_id, 
      'free', 
      7, 
      3,
      date_trunc('week', NOW()),
      date_trunc('week', NOW()) + INTERVAL '7 days'
    )
    RETURNING * INTO v_entitlement;
  END IF;

  -- Get current usage
  SELECT * INTO v_usage
  FROM get_user_current_usage(p_user_id);

  -- Check if quota exceeded
  IF v_usage.recipes_used >= v_entitlement.recipes_quota THEN
    RETURN QUERY SELECT
      false AS allowed,
      'recipe_quota_exceeded' AS reason,
      v_usage.recipes_used,
      v_entitlement.recipes_quota,
      v_usage.images_used,
      v_entitlement.images_quota;
  ELSE
    RETURN QUERY SELECT
      true AS allowed,
      NULL AS reason,
      v_usage.recipes_used,
      v_entitlement.recipes_quota,
      v_usage.images_used,
      v_entitlement.images_quota;
  END IF;
END;
$$;

-- Fix handle_subscription_webhook function
CREATE OR REPLACE FUNCTION handle_subscription_webhook(
  p_user_id UUID,
  p_platform TEXT,
  p_product_id TEXT,
  p_status TEXT,
  p_expires_at TIMESTAMPTZ DEFAULT NULL,
  p_renewed_at TIMESTAMPTZ DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  subscription_id UUID;
BEGIN
  -- Insert or update subscription
  INSERT INTO subscriptions (
    user_id,
    platform,
    product_id,
    status,
    expires_at,
    renewed_at
  ) VALUES (
    p_user_id,
    p_platform,
    p_product_id,
    p_status,
    p_expires_at,
    p_renewed_at
  )
  ON CONFLICT (user_id, platform, status)
  DO UPDATE SET
    product_id = EXCLUDED.product_id,
    expires_at = EXCLUDED.expires_at,
    renewed_at = EXCLUDED.renewed_at,
    updated_at = NOW()
  RETURNING id INTO subscription_id;

  RETURN subscription_id;
END;
$$;

-- Fix can_user_generate_image quota check function
CREATE OR REPLACE FUNCTION can_user_generate_image(p_user_id UUID)
RETURNS TABLE (
  allowed BOOLEAN,
  reason TEXT,
  images_used INT,
  images_quota INT
)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_entitlement RECORD;
  v_usage RECORD;
BEGIN
  -- Get entitlements
  SELECT * INTO v_entitlement
  FROM user_entitlements
  WHERE user_id = p_user_id;

  -- If no entitlement, create default free tier
  IF NOT FOUND THEN
    INSERT INTO user_entitlements (user_id, tier, recipes_quota, images_quota, current_period_start, current_period_end)
    VALUES (
      p_user_id, 
      'free', 
      7, 
      3,
      date_trunc('week', NOW()),
      date_trunc('week', NOW()) + INTERVAL '7 days'
    )
    RETURNING * INTO v_entitlement;
  END IF;

  -- If unlimited images, always allow
  IF v_entitlement.unlimited_images THEN
    RETURN QUERY SELECT
      true AS allowed,
      NULL AS reason,
      0 AS images_used,
      999999 AS images_quota;
    RETURN;
  END IF;

  -- Get current usage
  SELECT * INTO v_usage
  FROM get_user_current_usage(p_user_id);

  -- Check if quota exceeded
  IF v_usage.images_used >= v_entitlement.images_quota THEN
    RETURN QUERY SELECT
      false AS allowed,
      'image_quota_exceeded' AS reason,
      v_usage.images_used,
      v_entitlement.images_quota;
  ELSE
    RETURN QUERY SELECT
      true AS allowed,
      NULL AS reason,
      v_usage.images_used,
      v_entitlement.images_quota;
  END IF;
END;
$$;

-- Fix get_tier_config function
CREATE OR REPLACE FUNCTION get_tier_config(p_tier TEXT)
RETURNS TABLE (
  tier TEXT,
  recipes_quota INT,
  images_quota INT,
  unlimited_images BOOLEAN,
  display_name TEXT,
  price_monthly_usd INT
)
LANGUAGE plpgsql IMMUTABLE
SET search_path = 'public'
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p_tier,
    CASE 
      WHEN p_tier = 'free' THEN 10
      WHEN p_tier = 'pro' THEN 999999
      ELSE 10
    END AS recipes_quota,
    CASE 
      WHEN p_tier = 'free' THEN 3
      WHEN p_tier = 'pro' THEN 999999
      ELSE 3
    END AS images_quota,
    CASE 
      WHEN p_tier = 'pro' THEN true
      ELSE false
    END AS unlimited_images,
    CASE 
      WHEN p_tier = 'free' THEN 'Free'
      WHEN p_tier = 'pro' THEN 'Forked Pro'
      ELSE 'Free'
    END AS display_name,
    CASE 
      WHEN p_tier = 'free' THEN 0
      WHEN p_tier = 'pro' THEN 1199
      ELSE 0
    END AS price_monthly_usd;
END;
$$;

-- Fix get_recipe_comment_count function
CREATE OR REPLACE FUNCTION public.get_recipe_comment_count(p_recipe_id UUID)
RETURNS BIGINT
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  RETURN (
    SELECT COUNT(*)::BIGINT 
    FROM public.comments 
    WHERE recipe_id = p_recipe_id
  );
END;
$$;

-- Fix get_recipe_comments function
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
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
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
$$;

-- Fix get_recipe_feed function (latest version from 009_fix_get_recipe_feed_ambiguity.sql)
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
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = 'public'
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
$$;

-- Fix get_saved_recipes function
CREATE OR REPLACE FUNCTION public.get_saved_recipes(
  p_user_id UUID,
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
  created_at TIMESTAMPTZ,
  saved_at TIMESTAMPTZ,
  author_username TEXT,
  author_display_name TEXT,
  author_avatar_url TEXT
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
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
    r.created_at,
    s.created_at as saved_at,
    u.username as author_username,
    u.display_name as author_display_name,
    u.avatar_url as author_avatar_url
  FROM public.saves s
  INNER JOIN public.recipes r ON s.recipe_id = r.id
  INNER JOIN public.users u ON r.user_id = u.id
  WHERE s.user_id = p_user_id
    AND r.is_public = true
  ORDER BY s.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$;

-- Fix search_recipes function (latest version from 026_fix_search_function_overloading.sql)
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
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = 'public'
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

-- Fix update_notifications_updated_at trigger function
CREATE OR REPLACE FUNCTION update_notifications_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = 'public'
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Fix update_updated_at_column trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = 'public'
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Fix get_user_stats function
CREATE OR REPLACE FUNCTION public.get_user_stats(p_user_id UUID)
RETURNS TABLE (
  recipes_count BIGINT,
  followers_count BIGINT,
  following_count BIGINT,
  total_likes_received BIGINT
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    (SELECT COUNT(*)::BIGINT FROM public.recipes WHERE user_id = p_user_id AND is_public = true) as recipes_count,
    (SELECT COUNT(*)::BIGINT FROM public.follows WHERE following_id = p_user_id) as followers_count,
    (SELECT COUNT(*)::BIGINT FROM public.follows WHERE follower_id = p_user_id) as following_count,
    (SELECT COUNT(*)::BIGINT FROM public.likes l 
     INNER JOIN public.recipes r ON l.recipe_id = r.id 
     WHERE r.user_id = p_user_id) as total_likes_received;
END;
$$;

-- Fix handle_new_user trigger function (latest version from 20250130_add_onboarding_fields.sql)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  INSERT INTO public.users (id, username, display_name, has_completed_onboarding)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', 'user_' || substr(NEW.id::text, 1, 8)),
    COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.email),
    false
  );
  RETURN NEW;
END;
$$;

