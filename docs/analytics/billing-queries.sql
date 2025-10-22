-- Billing & Monetization Analytics Queries
-- Use these queries in Supabase SQL Editor or dashboard tools

-- ============================================
-- CONVERSION & REVENUE METRICS
-- ============================================

-- Daily active users by tier
SELECT 
  tier,
  DATE(created_at) as date,
  COUNT(DISTINCT user_id) as active_users
FROM usage_logs
JOIN user_entitlements USING (user_id)
WHERE created_at >= NOW() - INTERVAL '30 days'
GROUP BY tier, date
ORDER BY date DESC, tier;

-- Conversion rate (free → paid) last 30 days
SELECT 
  COUNT(CASE WHEN event = 'subscribed' THEN 1 END) * 100.0 / 
  NULLIF(COUNT(DISTINCT user_id), 0) as conversion_rate_pct,
  COUNT(CASE WHEN event = 'subscribed' THEN 1 END) as total_conversions,
  COUNT(DISTINCT user_id) as total_free_users
FROM subscription_history
WHERE created_at >= NOW() - INTERVAL '30 days';

-- Monthly recurring revenue (MRR)
SELECT 
  tier,
  COUNT(*) as subscribers,
  SUM(CASE 
    WHEN tier = 'plus' THEN 7.99
    WHEN tier = 'pro' THEN 14.99
    ELSE 0
  END) as mrr_usd,
  AVG(CASE 
    WHEN tier = 'plus' THEN 7.99
    WHEN tier = 'pro' THEN 14.99
    ELSE 0
  END) as arpu
FROM user_entitlements
WHERE subscription_status = 'active'
GROUP BY tier
ORDER BY 
  CASE tier
    WHEN 'pro' THEN 1
    WHEN 'plus' THEN 2
    WHEN 'free' THEN 3
  END;

-- Churn rate (last 30 days)
SELECT 
  COUNT(CASE WHEN event = 'canceled' THEN 1 END) * 100.0 / 
  NULLIF(COUNT(CASE WHEN event IN ('subscribed', 'renewed') THEN 1 END), 0) as churn_rate_pct,
  COUNT(CASE WHEN event = 'canceled' THEN 1 END) as cancellations,
  COUNT(CASE WHEN event IN ('subscribed', 'renewed') THEN 1 END) as active_subs
FROM subscription_history
WHERE created_at >= NOW() - INTERVAL '30 days';

-- Revenue trend (daily) last 7 days
SELECT 
  DATE(sh.created_at) as date,
  COUNT(CASE WHEN sh.event = 'subscribed' THEN 1 END) as new_subs,
  COUNT(CASE WHEN sh.event = 'renewed' THEN 1 END) as renewals,
  COUNT(CASE WHEN sh.event = 'canceled' THEN 1 END) as cancellations,
  SUM(CASE 
    WHEN sh.event IN ('subscribed', 'renewed') AND sh.tier = 'plus' THEN 7.99
    WHEN sh.event IN ('subscribed', 'renewed') AND sh.tier = 'pro' THEN 14.99
    ELSE 0
  END) as daily_revenue_usd
FROM subscription_history sh
WHERE created_at >= NOW() - INTERVAL '7 days'
GROUP BY date
ORDER BY date DESC;

-- ============================================
-- USAGE ANALYTICS
-- ============================================

-- Average usage per tier (current period)
SELECT 
  e.tier,
  COUNT(DISTINCT e.user_id) as users,
  AVG(COALESCE(recipe_counts.count, 0)) as avg_recipes_per_user,
  AVG(COALESCE(image_counts.count, 0)) as avg_images_per_user,
  SUM(COALESCE(recipe_counts.count, 0)) as total_recipes,
  SUM(COALESCE(image_counts.count, 0)) as total_images
FROM user_entitlements e
LEFT JOIN (
  SELECT user_id, COUNT(*) as count
  FROM usage_logs
  WHERE event_type = 'recipe_generated'
    AND created_at >= DATE_TRUNC('month', NOW())
  GROUP BY user_id
) recipe_counts ON e.user_id = recipe_counts.user_id
LEFT JOIN (
  SELECT user_id, COUNT(*) as count
  FROM usage_logs
  WHERE event_type = 'image_generated'
    AND created_at >= DATE_TRUNC('month', NOW())
  GROUP BY user_id
) image_counts ON e.user_id = image_counts.user_id
GROUP BY e.tier
ORDER BY 
  CASE e.tier
    WHEN 'pro' THEN 1
    WHEN 'plus' THEN 2
    WHEN 'free' THEN 3
  END;

-- Quota utilization (how close users are to limits)
WITH user_usage AS (
  SELECT 
    e.user_id,
    e.tier,
    e.recipes_quota,
    e.images_quota,
    COALESCE(r.recipes_used, 0) as recipes_used,
    COALESCE(i.images_used, 0) as images_used
  FROM user_entitlements e
  LEFT JOIN (
    SELECT user_id, COUNT(*) as recipes_used
    FROM usage_logs
    WHERE event_type = 'recipe_generated'
      AND created_at >= DATE_TRUNC('month', NOW())
    GROUP BY user_id
  ) r ON e.user_id = r.user_id
  LEFT JOIN (
    SELECT user_id, COUNT(*) as images_used
    FROM usage_logs
    WHERE event_type = 'image_generated'
      AND created_at >= DATE_TRUNC('month', NOW())
    GROUP BY user_id
  ) i ON e.user_id = i.user_id
)
SELECT 
  tier,
  COUNT(*) as total_users,
  COUNT(CASE WHEN recipes_used >= recipes_quota THEN 1 END) as users_at_recipe_limit,
  COUNT(CASE WHEN recipes_used >= recipes_quota * 0.8 THEN 1 END) as users_above_80pct,
  AVG(recipes_used * 100.0 / NULLIF(recipes_quota, 0)) as avg_recipe_utilization_pct
FROM user_usage
GROUP BY tier
ORDER BY 
  CASE tier
    WHEN 'pro' THEN 1
    WHEN 'plus' THEN 2
    WHEN 'free' THEN 3
  END;

-- Total cost (estimated) last 30 days
SELECT 
  DATE_TRUNC('day', created_at) as date,
  SUM(COALESCE(cost_usd, 0)) as total_cost_usd,
  COUNT(CASE WHEN event_type = 'recipe_generated' THEN 1 END) as recipes_generated,
  COUNT(CASE WHEN event_type = 'image_generated' THEN 1 END) as images_generated
FROM usage_logs
WHERE created_at >= NOW() - INTERVAL '30 days'
GROUP BY date
ORDER BY date DESC;

-- Cost by user (top spenders)
SELECT 
  u.user_id,
  u.username,
  e.tier,
  SUM(COALESCE(ul.cost_usd, 0)) as total_cost_usd,
  COUNT(CASE WHEN ul.event_type = 'recipe_generated' THEN 1 END) as recipes_generated,
  COUNT(CASE WHEN ul.event_type = 'image_generated' THEN 1 END) as images_generated
FROM usage_logs ul
JOIN users u ON ul.user_id = u.id
JOIN user_entitlements e ON ul.user_id = e.user_id
WHERE ul.created_at >= NOW() - INTERVAL '30 days'
GROUP BY u.user_id, u.username, e.tier
ORDER BY total_cost_usd DESC
LIMIT 50;

-- ============================================
-- PAYWALL & UPGRADE FUNNEL
-- ============================================

-- Quota limit hits (paywall triggers) last 7 days
-- NOTE: This uses telemetry events, not database tables
-- You'll need to query your telemetry backend (e.g., Mixpanel, Amplitude)
-- Example query structure:
/*
SELECT 
  DATE(timestamp) as date,
  quota_type,
  tier,
  COUNT(*) as limit_hits,
  COUNT(DISTINCT user_id) as unique_users
FROM telemetry_events
WHERE event_name = 'quota_limit_hit'
  AND timestamp >= NOW() - INTERVAL '7 days'
GROUP BY date, quota_type, tier
ORDER BY date DESC, quota_type, tier;
*/

-- Subscription lifecycle events
SELECT 
  event,
  tier,
  COUNT(*) as event_count,
  DATE(created_at) as date
FROM subscription_history
WHERE created_at >= NOW() - INTERVAL '30 days'
GROUP BY event, tier, date
ORDER BY date DESC, event;

-- Upgrade path analysis (free → plus vs free → pro)
SELECT 
  tier as upgraded_to,
  COUNT(*) as upgrades,
  AVG(EXTRACT(EPOCH FROM (created_at - user_created_at)) / 86400) as avg_days_to_upgrade
FROM subscription_history sh
JOIN users u ON sh.user_id = u.id
WHERE event = 'subscribed'
  AND sh.created_at >= NOW() - INTERVAL '90 days'
GROUP BY tier;

-- ============================================
-- HEALTH & MONITORING
-- ============================================

-- Subscriptions with payment issues
SELECT 
  user_id,
  tier,
  subscription_status,
  current_period_end,
  cancel_at_period_end
FROM user_entitlements
WHERE subscription_status IN ('past_due', 'incomplete')
ORDER BY current_period_end;

-- Users approaching quota limits (potential upsell targets)
WITH current_usage AS (
  SELECT * FROM get_user_current_usage(user_id) -- Note: This is per-user, use in app
)
SELECT 
  e.user_id,
  u.username,
  e.tier,
  e.recipes_quota,
  e.images_quota,
  -- Note: Would need to aggregate from usage_logs in actual query
  'See individual user query' as usage_note
FROM user_entitlements e
JOIN users u ON e.user_id = u.id
WHERE e.tier = 'free'
  AND e.current_period_end > NOW()
ORDER BY e.user_id;

-- Failed webhook events (if logging to separate table)
-- NOTE: You may want to add a webhook_logs table for this
/*
CREATE TABLE webhook_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL,
  event_id TEXT,
  success BOOLEAN NOT NULL,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

SELECT 
  event_type,
  COUNT(*) as total_events,
  COUNT(CASE WHEN success = false THEN 1 END) as failures,
  COUNT(CASE WHEN success = false THEN 1 END) * 100.0 / COUNT(*) as failure_rate_pct
FROM webhook_logs
WHERE created_at >= NOW() - INTERVAL '7 days'
GROUP BY event_type;
*/

-- ============================================
-- EXAMPLE: Dashboard Summary Query
-- ============================================
-- Combines key metrics for a single dashboard view

WITH metrics AS (
  SELECT 
    (SELECT COUNT(*) FROM user_entitlements WHERE subscription_status = 'active') as active_subs,
    (SELECT COUNT(*) FROM user_entitlements WHERE tier = 'free') as free_users,
    (SELECT COUNT(*) FROM user_entitlements WHERE tier = 'plus') as plus_users,
    (SELECT COUNT(*) FROM user_entitlements WHERE tier = 'pro') as pro_users,
    (SELECT SUM(CASE WHEN tier = 'plus' THEN 7.99 WHEN tier = 'pro' THEN 14.99 ELSE 0 END)
     FROM user_entitlements WHERE subscription_status = 'active') as mrr,
    (SELECT COUNT(*) FROM subscription_history WHERE event = 'subscribed' AND created_at >= NOW() - INTERVAL '30 days') as new_subs_30d,
    (SELECT COUNT(*) FROM subscription_history WHERE event = 'canceled' AND created_at >= NOW() - INTERVAL '30 days') as cancellations_30d,
    (SELECT SUM(cost_usd) FROM usage_logs WHERE created_at >= NOW() - INTERVAL '30 days') as total_cost_30d
)
SELECT 
  active_subs,
  free_users,
  plus_users,
  pro_users,
  ROUND(mrr::numeric, 2) as mrr_usd,
  new_subs_30d,
  cancellations_30d,
  CASE 
    WHEN new_subs_30d > 0 THEN 
      ROUND((cancellations_30d * 100.0 / new_subs_30d)::numeric, 2)
    ELSE 0
  END as churn_rate_pct,
  ROUND(total_cost_30d::numeric, 2) as ai_cost_30d_usd,
  CASE 
    WHEN total_cost_30d > 0 THEN 
      ROUND((mrr / total_cost_30d)::numeric, 2)
    ELSE NULL
  END as revenue_to_cost_ratio
FROM metrics;

