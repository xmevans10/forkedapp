/**
 * Candidate generation (recall) service for FYP algorithm
 * Generates initial candidates from multiple sources before ranking
 */

import { supabase } from '../supabase';
import { UUID } from '@types';

/**
 * Recall strategy: Most recent public recipes
 * Fallback baseline recall strategy
 */
export async function recallByRecency(
  limit: number = 200,
  excludeIds?: UUID[]
): Promise<UUID[]> {
  const { data, error } = await supabase
    .from('recipes')
    .select('id')
    .eq('is_public', true)
    .not('id', 'in', `(${excludeIds?.join(',') || 'null'})`)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Recall by recency failed:', error);
    return [];
  }

  return (data || []).map((r: { id: UUID }) => r.id);
}

/**
 * Recall strategy: User engagement history similarity
 * Finds recipes similar to ones user has engaged with
 */
export async function recallByUserEngagement(
  userId: UUID,
  limit: number = 400,
  lookbackDays: number = 30
): Promise<UUID[]> {
  try {
    // Get recently engaged recipes (saved, liked, cooked)
    const lookbackDate = new Date(Date.now() - lookbackDays * 24 * 60 * 60 * 1000).toISOString();

    const { data: engagedRecipes, error: engageError } = await supabase
      .from('engagement_events')
      .select('recipe_id')
      .eq('user_id', userId)
      .gte('created_at', lookbackDate)
      .in('event_type', ['save', 'like', 'cook'])
      .distinct();

    if (engageError || !engagedRecipes || engagedRecipes.length === 0) {
      return [];
    }

    const engagedRecipeIds = engagedRecipes
      .map((e: { recipe_id: UUID | null }) => e.recipe_id)
      .filter((id: UUID | null): id is UUID => typeof id === 'string');
    if (engagedRecipeIds.length === 0) return [];

    // Find recipes with similar characteristics
    const { data: engagedDetails } = await supabase
      .from('recipes')
      .select('dietary_tags, style, difficulty')
      .in('id', engagedRecipeIds);

    if (!engagedDetails || engagedDetails.length === 0) return [];

    // Extract common tags and styles
    const allTags = engagedDetails.flatMap((r: { dietary_tags?: string[] | null }) => r.dietary_tags || []);
    const allStyles = engagedDetails
      .map((r: { style?: string | null }) => r.style)
      .filter((style: string | null | undefined): style is string => typeof style === 'string' && style.length > 0);
    const commonTags = [...new Set(allTags)].slice(0, 5);
    const commonStyles = [...new Set(allStyles)].slice(0, 3);

    // Get recipes with similar tags/styles
    let query = supabase
      .from('recipes')
      .select('id')
      .eq('is_public', true)
      .not('id', 'in', `(${engagedRecipeIds.join(',')})`);

    if (commonTags.length > 0) {
      query = query.overlaps('dietary_tags', commonTags);
    }
    if (commonStyles.length > 0) {
      query = query.in('style', commonStyles);
    }

    const { data: similarRecipes } = await query.limit(limit);

    return (similarRecipes || []).map((r: { id: UUID }) => r.id);
  } catch (error) {
    console.error('Recall by user engagement failed:', error);
    return [];
  }
}

/**
 * Recall strategy: Follow graph expansion
 * Gets recipes from followed users and 2-hop follows
 */
export async function recallByFollowGraph(
  userId: UUID,
  limit: number = 200,
  hops: number = 1
): Promise<UUID[]> {
  try {
    let followingIds: UUID[] = [];

    if (hops >= 1) {
      // Get direct follows
      const { data: directFollows, error: followError } = await supabase
        .from('follows')
        .select('following_id')
        .eq('follower_id', userId);

      if (followError || !directFollows) return [];
      const typedDirect = Array.isArray(directFollows) ? directFollows : [];
      followingIds = typedDirect
        .map((f: { following_id: UUID | null }) => f.following_id)
        .filter((id: UUID | null): id is UUID => typeof id === 'string');
    }

    if (hops >= 2 && followingIds.length > 0) {
      // Get 2-hop follows (follows of follows)
      const { data: secondaryFollows } = await supabase
        .from('follows')
        .select('following_id')
        .in('follower_id', followingIds)
        .not('following_id', 'eq', userId); // Exclude self

      if (secondaryFollows) {
        const secondaryIds = secondaryFollows
          .map((f: { following_id: UUID | null }) => f.following_id)
          .filter(
            (id: UUID | null): id is UUID =>
              typeof id === 'string' && !followingIds.includes(id)
          );
        followingIds = [...followingIds, ...secondaryIds].slice(0, 100);
      }
    }

    if (followingIds.length === 0) return [];

    // Get recipes from followed users
    const { data: followedRecipes } = await supabase
      .from('recipes')
      .select('id')
      .eq('is_public', true)
      .in('user_id', followingIds)
      .order('created_at', { ascending: false })
      .limit(limit);

    return (followedRecipes || []).map((r: { id: UUID }) => r.id);
  } catch (error) {
    console.error('Recall by follow graph failed:', error);
    return [];
  }
}

/**
 * Recall strategy: Trending recipes within user cohorts
 * Gets trending recipes within the user's dietary/cuisine preference cohort
 */
export async function recallByTrending(
  userDietaryPrefs?: string[],
  userCuisinePrefs?: string[],
  limit: number = 200,
  trendingWindowDays: number = 7
): Promise<UUID[]> {
  try {
    const trendingDate = new Date(Date.now() - trendingWindowDays * 24 * 60 * 60 * 1000).toISOString();

    let query = supabase
      .from('recipes')
      .select('id')
      .eq('is_public', true)
      .gte('created_at', trendingDate);

    // Apply optional filters
    if (userDietaryPrefs && userDietaryPrefs.length > 0) {
      query = query.overlaps('dietary_tags', userDietaryPrefs);
    }

    if (userCuisinePrefs && userCuisinePrefs.length > 0) {
      query = query.in('style', userCuisinePrefs);
    }

    // Order by engagement (use cached counts)
    const { data: trendingRecipes } = await query
      .order('cached_likes_count', { ascending: false })
      .limit(limit);

    return (trendingRecipes || []).map((r: { id: UUID }) => r.id);
  } catch (error) {
    console.error('Recall by trending failed:', error);
    return [];
  }
}

/**
 * Recall strategy: Long-tail exploration
 * Gets lesser-known recipes from less popular creators and cuisines
 */
export async function recallExploration(
  excludeIds?: UUID[],
  limit: number = 200
): Promise<UUID[]> {
  try {
    let query = supabase
      .from('recipes')
      .select('id')
      .eq('is_public', true)
      .lt('cached_likes_count', 100); // Lower engagement threshold

    if (excludeIds && excludeIds.length > 0) {
      query = query.not('id', 'in', `(${excludeIds.join(',')})`);
    }

    const { data: explorableRecipes } = await query
      .order('created_at', { ascending: false })
      .limit(limit);

    return (explorableRecipes || []).map((r: { id: UUID }) => r.id);
  } catch (error) {
    console.error('Recall exploration failed:', error);
    return [];
  }
}

/**
 * Safety filter: Remove blocked, reported, or low-quality recipes
 */
export async function applyRecipeSafetyFilters(
  recipeIds: UUID[],
  userId?: UUID
): Promise<UUID[]> {
  if (recipeIds.length === 0) return [];

  try {
    // Fetch user preferences (muted, blocked)
    let userBlockedIds: UUID[] = [];
    if (userId) {
      const { data: prefs } = await supabase
        .from('user_preferences')
        .select('blocked_recipes, muted_creators')
        .eq('user_id', userId)
        .single();

      if (prefs) {
        userBlockedIds = prefs.blocked_recipes || [];
      }
    }

    // Fetch recipe safety info
    const { data: recipeData } = await supabase
      .from('recipes')
      .select('id, safety_flags, report_count')
      .in('id', recipeIds);

    if (!recipeData) return [];
    type RecipeSafetyRow = {
      id: UUID;
      safety_flags?: string[] | null;
      report_count?: number | null;
    };
    const safetyRows: RecipeSafetyRow[] = Array.isArray(recipeData) ? recipeData : [];

    // Filter out:
    // 1. User-blocked recipes
    // 2. Recipes with safety flags (spam, duplicate, ai-generated)
    // 3. High report count (>5)
    const filtered = safetyRows
      .filter(r => !userBlockedIds.includes(r.id))
      .filter(r => !r.safety_flags || r.safety_flags.length === 0)
      .filter(r => (r.report_count || 0) <= 5)
      .map(r => r.id);

    return filtered;
  } catch (error) {
    console.error('Recipe safety filter failed:', error);
    return recipeIds; // Return unfiltered on error
  }
}

/**
 * Allergen filter: Remove recipes with user allergens
 */
export async function applyAllergenFilter(
  recipeIds: UUID[],
  userAllergens?: string[]
): Promise<UUID[]> {
  if (!userAllergens || userAllergens.length === 0) return recipeIds;

  try {
    const { data: recipeData } = await supabase
      .from('recipes')
      .select('id, dietary_tags, ingredients')
      .in('id', recipeIds);

    if (!recipeData) return recipeIds;
    type RecipeAllergenRow = {
      id: UUID;
      dietary_tags?: string[] | null;
    };
    const allergenRows: RecipeAllergenRow[] = Array.isArray(recipeData) ? recipeData : [];

    const filtered = allergenRows
      .filter(r => {
        // Check if recipe contains any allergens
        const recipeTags = r.dietary_tags || [];
        const hasAllergen = userAllergens.some(allergen =>
          recipeTags.some(tag => tag.toLowerCase().includes(allergen.toLowerCase()))
        );
        return !hasAllergen;
      })
      .map(r => r.id);

    return filtered;
  } catch (error) {
    console.error('Allergen filter failed:', error);
    return recipeIds;
  }
}

/**
 * Creator diversity filter: Limit consecutive recipes from same creator
 * Returns IDs with diversity constraint applied
 */
export function applyCreatorDiversityFilter(
  recipeData: Array<{ id: UUID; user_id: UUID }>,
  maxConsecutiveSameCreator: number = 2
): UUID[] {
  const result: UUID[] = [];
  let lastCreatorId: UUID | null = null;
  let consecutiveCount = 0;

  for (const recipe of recipeData) {
    if (recipe.user_id === lastCreatorId) {
      consecutiveCount++;
      if (consecutiveCount > maxConsecutiveSameCreator) {
        continue; // Skip this recipe
      }
    } else {
      lastCreatorId = recipe.user_id;
      consecutiveCount = 1;
    }
    result.push(recipe.id);
  }

  return result;
}

/**
 * Main candidate generation function
 * Combines all recall strategies with diversity
 */
export async function generateCandidates(
  userId?: UUID,
  candidatePoolSize: number = 1000
): Promise<UUID[]> {
  const candidates = new Set<UUID>();

  try {
    // Get user profile for personalization
    let userDietaryPrefs: string[] = [];
    let userAllergens: string[] = [];
    let userCuisinePrefs: string[] = [];

    if (userId) {
      const { data: user } = await supabase
        .from('users')
        .select('dietary_preferences, allergens')
        .eq('id', userId)
        .single();

      if (user) {
        userDietaryPrefs = user.dietary_preferences || [];
        userAllergens = user.allergens || [];
      }

      const { data: prefs } = await supabase
        .from('user_preferences')
        .select('muted_cuisines')
        .eq('user_id', userId)
        .single();

      if (prefs) {
        userCuisinePrefs = prefs.muted_cuisines || [];
      }
    }

    // 1. Personalized: User engagement history
    if (userId) {
      const engagementCands = await recallByUserEngagement(userId, 400);
      engagementCands.forEach(id => candidates.add(id));
    }

    // 2. Graph: Follow relationships
    if (userId) {
      const followCands = await recallByFollowGraph(userId, 200, 2);
      followCands.forEach(id => candidates.add(id));
    }

    // 3. Trending: Cohort-based trending
    const trendingCands = await recallByTrending(userDietaryPrefs, userCuisinePrefs, 200);
    trendingCands.forEach(id => candidates.add(id));

    // 4. Exploration: Long-tail discovery (10-15% of total)
    const explorationSize = Math.ceil(candidatePoolSize * 0.12);
    const exploreCands = await recallExploration(Array.from(candidates), explorationSize);
    exploreCands.forEach(id => candidates.add(id));

    // 5. Fallback: Recency if not enough candidates
    if (candidates.size < 100) {
      const recencyCands = await recallByRecency(300);
      recencyCands.forEach(id => candidates.add(id));
    }

    let candidateArray = Array.from(candidates);

    // Apply safety filters
    candidateArray = await applyRecipeSafetyFilters(candidateArray, userId);

    // Apply allergen filters
    if (userAllergens.length > 0) {
      candidateArray = await applyAllergenFilter(candidateArray, userAllergens);
    }

    // Limit to desired pool size
    return candidateArray.slice(0, candidatePoolSize);
  } catch (error) {
    console.error('Candidate generation failed:', error);
    // Return fallback recency results
    return recallByRecency(candidatePoolSize);
  }
}
