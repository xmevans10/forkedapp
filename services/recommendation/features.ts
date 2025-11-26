/**
 * Feature computation service for FYP ranking
 * Aggregates user engagement history, preferences, and recipe signals
 */

import { supabase } from '../supabase';
import { UUID } from '@types';

/**
 * User feature vector for ranking
 */
export interface UserFeatureVector {
  user_id: UUID;
  
  // Profile features
  skill_level: string;
  price_sensitivity: string;
  
  // Preference features
  dietary_preferences: string[];
  muted_ingredients: string[];
  muted_cuisines: string[];
  
  // Engagement history (aggregated)
  avg_dwell_time_ms: number;
  save_rate: number; // saves / impressions
  cook_rate: number; // cooks / impressions
  like_rate: number; // likes / impressions
  
  // Temporal patterns
  last_active_at: number;
  activity_recency_days: number;
  
  // Exploration state
  exploration_enabled: boolean;
  diversity_preference: 'high' | 'balanced' | 'low';
}

/**
 * Recipe feature vector for ranking
 */
export interface RecipeFeatureVector {
  recipe_id: UUID;
  
  // Content features
  cuisine: string;
  difficulty: string;
  dietary_tags: string[];
  meal_type: string | null;
  
  // Quality signals
  health_score: number;
  originality_score: number;
  ingredient_count: number;
  cook_time: number | null;
  
  // Engagement metrics (cached)
  engagement_rate: number; // (likes + saves + remixes) / cached_views
  save_rate: number;
  cook_rate: number;
  
  // Creator quality
  creator_engagement_rate: number;
  creator_is_verified: boolean;
  
  // Recency and freshness
  age_hours: number;
  engagement_decay_multiplier: number; // freshness boost
  
  // Safety
  safety_flags: string[];
  report_count: number;
}

/**
 * Compute user features from profile and engagement history
 */
export async function getUserFeatures(userId: UUID): Promise<UserFeatureVector | null> {
  try {
    // Fetch user profile
    const { data: user, error: userError } = await supabase
      .from('users')
      .select(`
        id,
        skill_level,
        price_sensitivity,
        dietary_preferences,
        created_at
      `)
      .eq('id', userId)
      .single();

    if (userError || !user) {
      console.error('Error fetching user profile:', userError);
      return null;
    }

    // Fetch user preferences
    const { data: prefs } = await supabase
      .from('user_preferences')
      .select('muted_ingredients, muted_cuisines, exploration_mode_enabled, diversity_preference')
      .eq('user_id', userId)
      .single();

    // Fetch engagement history (last 7 days)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const { data: events } = await supabase
      .from('engagement_events')
      .select('event_type, dwell_time_ms')
      .eq('user_id', userId)
      .gte('created_at', sevenDaysAgo);
    type EngagementEvent = { event_type: string; dwell_time_ms?: number | null };
    const typedEvents: EngagementEvent[] = Array.isArray(events) ? events : [];

    // Calculate engagement metrics
    const eventCounts = {
      impressions: typedEvents.filter(e => e.event_type === 'impression').length || 0,
      dwells: typedEvents.filter(e => e.event_type === 'dwell') || [],
      saves: typedEvents.filter(e => e.event_type === 'save').length || 0,
      cooks: typedEvents.filter(e => e.event_type === 'cook').length || 0,
      likes: typedEvents.filter(e => e.event_type === 'like').length || 0,
    };

    const avgDwellTime = eventCounts.dwells.length > 0
      ? eventCounts.dwells.reduce((sum: number, e: EngagementEvent) => sum + (e.dwell_time_ms || 0), 0) / eventCounts.dwells.length
      : 0;

    const userAgeDays = Math.floor(
      (Date.now() - new Date(user.created_at).getTime()) / (24 * 60 * 60 * 1000)
    );

    return {
      user_id: user.id,
      skill_level: user.skill_level || 'intermediate',
      price_sensitivity: user.price_sensitivity || 'moderate',
      dietary_preferences: user.dietary_preferences || [],
      muted_ingredients: prefs?.muted_ingredients || [],
      muted_cuisines: prefs?.muted_cuisines || [],
      avg_dwell_time_ms: avgDwellTime,
      save_rate: eventCounts.impressions > 0 ? eventCounts.saves / eventCounts.impressions : 0,
      cook_rate: eventCounts.impressions > 0 ? eventCounts.cooks / eventCounts.impressions : 0,
      like_rate: eventCounts.impressions > 0 ? eventCounts.likes / eventCounts.impressions : 0,
      last_active_at: Date.now(),
      activity_recency_days: userAgeDays,
      exploration_enabled: prefs?.exploration_mode_enabled ?? true,
      diversity_preference: prefs?.diversity_preference || 'balanced',
    };
  } catch (error) {
    console.error('getUserFeatures failed:', error);
    return null;
  }
}

/**
 * Compute recipe features from content and engagement data
 */
export async function getRecipeFeatures(recipeId: UUID): Promise<RecipeFeatureVector | null> {
  try {
    // Fetch recipe with engagement metrics
    const { data: recipe, error: recipeError } = await supabase
      .from('recipes')
      .select(`
        id,
        style,
        difficulty,
        dietary_tags,
        meal_type,
        health_score,
        originality_score,
        ingredient_count,
        cook_time,
        cached_likes_count,
        cached_saves_count,
        cached_remixes_count,
        cached_views_count,
        report_count,
        safety_flags,
        created_at,
        user_id
      `)
      .eq('id', recipeId)
      .single();

    if (recipeError || !recipe) {
      console.error('Error fetching recipe:', recipeError);
      return null;
    }

    // Fetch creator quality
    const { data: creatorQuality } = await supabase
      .from('creator_quality')
      .select('avg_engagement_rate, is_verified')
      .eq('creator_id', recipe.user_id)
      .single();

    // Calculate engagement metrics
    const totalEngagement = (recipe.cached_likes_count || 0) +
      (recipe.cached_saves_count || 0) +
      (recipe.cached_remixes_count || 0);
    const views = recipe.cached_views_count || 1; // Avoid division by zero
    const engagementRate = totalEngagement / views;
    const saveRate = (recipe.cached_saves_count || 0) / views;
    const cookRate = 0; // Would need a separate cook tracking metric

    // Calculate freshness decay
    const ageHours = (Date.now() - new Date(recipe.created_at).getTime()) / (60 * 60 * 1000);
    const engagementDecay = Math.exp(-ageHours / (24 * 7)); // Half-life of 1 week

    return {
      recipe_id: recipe.id,
      cuisine: recipe.style || 'unknown',
      difficulty: recipe.difficulty || 'medium',
      dietary_tags: recipe.dietary_tags || [],
      meal_type: recipe.meal_type,
      health_score: recipe.health_score || 0,
      originality_score: recipe.originality_score || 1.0,
      ingredient_count: recipe.ingredient_count || 0,
      cook_time: recipe.cook_time,
      engagement_rate: engagementRate,
      save_rate: saveRate,
      cook_rate: cookRate,
      creator_engagement_rate: creatorQuality?.avg_engagement_rate || 0,
      creator_is_verified: creatorQuality?.is_verified || false,
      age_hours: ageHours,
      engagement_decay_multiplier: engagementDecay,
      safety_flags: recipe.safety_flags || [],
      report_count: recipe.report_count || 0,
    };
  } catch (error) {
    console.error('getRecipeFeatures failed:', error);
    return null;
  }
}

/**
 * Compute similarity score between user and recipe features
 * Returns 0-1 score
 */
export function computeUserRecipeSimilarity(userFeatures: UserFeatureVector, recipeFeatures: RecipeFeatureVector): number {
  let score = 0.5; // Start at neutral
  let factorCount = 0;

  // Dietary compatibility (high weight)
  if (recipeFeatures.dietary_tags.length > 0) {
    const matches = recipeFeatures.dietary_tags.filter(tag =>
      userFeatures.dietary_preferences.includes(tag)
    ).length;
    const dietaryScore = matches / Math.max(recipeFeatures.dietary_tags.length, 1);
    score += dietaryScore * 0.2; // 20% weight
    factorCount += 1;
  }

  // Difficulty alignment with skill level
  const skillToDifficulty: Record<string, number> = {
    beginner: 1,
    intermediate: 2,
    advanced: 3,
  };
  const difficultyMap: Record<string, number> = {
    easy: 1,
    medium: 2,
    hard: 3,
  };
  const userSkill = skillToDifficulty[userFeatures.skill_level] || 2;
  const recipeDiff = difficultyMap[recipeFeatures.difficulty] || 2;
  const difficultyScore = 1 - Math.abs(userSkill - recipeDiff) / 3; // Closer to user skill = higher score
  score += difficultyScore * 0.15; // 15% weight
  factorCount += 1;

  // Muted cuisines penalty
  if (userFeatures.muted_cuisines.includes(recipeFeatures.cuisine)) {
    score -= 0.3; // Penalize muted cuisines
  }

  // Muted ingredients penalty
  const muteIntersection = recipeFeatures.dietary_tags.filter(ing =>
    userFeatures.muted_ingredients.includes(ing)
  ).length;
  if (muteIntersection > 0) {
    score -= (muteIntersection / recipeFeatures.dietary_tags.length) * 0.2;
  }

  // Clamp score to 0-1
  return Math.max(0, Math.min(1, score));
}

/**
 * Batch compute features for multiple recipes
 */
export async function getRecipeFeaturesForIds(recipeIds: UUID[]): Promise<Map<UUID, RecipeFeatureVector>> {
  const features = new Map<UUID, RecipeFeatureVector>();

  for (const recipeId of recipeIds) {
    const features_data = await getRecipeFeatures(recipeId);
    if (features_data) {
      features.set(recipeId, features_data);
    }
  }

  return features;
}



