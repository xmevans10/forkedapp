/**
 * Ranking service for FYP algorithm
 * Scores candidates and applies business logic re-ranking
 */

import { UUID } from '@types';
import {
  getUserFeatures,
  getRecipeFeatures,
  computeUserRecipeSimilarity,
  UserFeatureVector,
  RecipeFeatureVector,
} from './features';
import { applyCreatorDiversityFilter } from './recall';
import { supabase } from '../supabase';

/**
 * Ranking score components
 */
export interface RankingScore {
  recipeId: UUID;
  totalScore: number;
  components: {
    engagement: number; // Expected engagement probability
    personalization: number; // User-recipe fit
    freshness: number; // Recency with decay
    quality: number; // Content quality signals
    diversity: number; // Diversity bonus
  };
}

/**
 * Compute composite ranking score for a recipe
 * score = w1*E[engagement] + w2*personalization + w3*freshness - w4*quality_risk + w5*diversity
 */
export function computeRankingScore(
  userFeatures: UserFeatureVector,
  recipeFeatures: RecipeFeatureVector,
  diversityBonus: number = 0
): RankingScore {
  // Weights (tunable via experiments)
  const weights = {
    engagement: 0.30,
    personalization: 0.25,
    freshness: 0.20,
    quality: 0.15,
    diversity: 0.10,
  };

  // Component 1: Expected engagement (save, cook probability)
  // Based on recipe engagement history
  const engagementScore = Math.min(
    recipeFeatures.engagement_rate * 10, // Scale up for visibility
    1.0
  );

  // Component 2: Personalization (user-recipe alignment)
  const personalizationScore = computeUserRecipeSimilarity(userFeatures, recipeFeatures);

  // Component 3: Freshness with decay curve
  // Newer recipes get a boost, older recipes decay
  const ageScore = Math.max(0, 1 - Math.log(recipeFeatures.age_hours + 1) / Math.log(168 + 1)); // Log decay over 1 week
  const freshnessScore = ageScore * recipeFeatures.engagement_decay_multiplier;

  // Component 4: Quality (inverse of risk)
  // Penalize recipes with safety flags or high report count
  let qualityScore = 1.0;
  if (recipeFeatures.safety_flags.length > 0) {
    qualityScore -= recipeFeatures.safety_flags.length * 0.1;
  }
  qualityScore -= Math.min(recipeFeatures.report_count * 0.05, 0.5);
  qualityScore = Math.max(0, qualityScore);

  // Component 5: Diversity bonus
  // Applied during re-ranking based on session position
  const diversityScore = diversityBonus;

  // Compute total weighted score
  const totalScore =
    weights.engagement * engagementScore +
    weights.personalization * personalizationScore +
    weights.freshness * freshnessScore +
    weights.quality * qualityScore +
    weights.diversity * diversityScore;

  return {
    recipeId: recipeFeatures.recipe_id,
    totalScore: Math.max(0, totalScore), // Clamp to 0-1
    components: {
      engagement: engagementScore,
      personalization: personalizationScore,
      freshness: freshnessScore,
      quality: qualityScore,
      diversity: diversityScore,
    },
  };
}

/**
 * Rank recipes with user features (internal-only)
 * Returns sorted recipes by score
 * Used internally by scoreAndRankCandidates - not part of public API
 */
async function rankRecipes(
  userFeatures: UserFeatureVector | null,
  recipeIds: UUID[],
  limit: number = 50
): Promise<RankingScore[]> {
  if (recipeIds.length === 0) return [];

  try {
    const scores: RankingScore[] = [];

    for (const recipeId of recipeIds) {
      const recipeFeatures = await getRecipeFeatures(recipeId);
      if (!recipeFeatures) continue;

      const score = computeRankingScore(
        userFeatures || {
          user_id: '' as UUID,
          skill_level: 'intermediate',
          price_sensitivity: 'moderate',
          dietary_preferences: [],
          muted_ingredients: [],
          muted_cuisines: [],
          avg_dwell_time_ms: 0,
          save_rate: 0,
          cook_rate: 0,
          like_rate: 0,
          last_active_at: Date.now(),
          activity_recency_days: 0,
          exploration_enabled: true,
          diversity_preference: 'balanced',
        },
        recipeFeatures
      );

      scores.push(score);
    }

    // Sort by total score descending
    scores.sort((a, b) => b.totalScore - a.totalScore);

    return scores.slice(0, limit);
  } catch (error) {
    console.error('rankRecipes failed:', error);
    return [];
  }
}

/**
 * Re-rank results for diversity and serendipity
 * Applies business logic: diversity constraints, exploration injection
 */
export async function reRankForDiversity(
  rankedRecipes: RankingScore[],
  diversityMode: 'high' | 'balanced' | 'low' = 'balanced',
  sessionSize: number = 20
): Promise<UUID[]> {
  if (rankedRecipes.length === 0) return [];

  try {
    // Fetch creator info for diversity filtering
    const recipeIds = rankedRecipes.map(r => r.recipeId);
    const { data: recipeData } = await supabase
      .from('recipes')
      .select('id, user_id')
      .in('id', recipeIds);

    if (!recipeData) return recipeIds.slice(0, sessionSize);

    type RecipeOwner = { id: UUID; user_id: UUID };
    const typedRecipeData: RecipeOwner[] = Array.isArray(recipeData)
      ? recipeData.map(recipe => ({
          id: recipe.id as UUID,
          user_id: recipe.user_id as UUID,
        }))
      : [];

    // Map scores to recipe data
    const recipeMap = new Map<UUID, RecipeOwner>(typedRecipeData.map(r => [r.id, r]));

    // Re-ranking rules based on diversity mode
    let reRanked = rankedRecipes;

    if (diversityMode === 'high') {
      // Alternate between high and lower-scored items for more variety
      const topTier = reRanked.slice(0, Math.floor(reRanked.length / 3));
      const midTier = reRanked.slice(
        Math.floor(reRanked.length / 3),
        Math.floor((2 * reRanked.length) / 3)
      );
      const lowTier = reRanked.slice(Math.floor((2 * reRanked.length) / 3));

      const interleaved: RankingScore[] = [];
      for (let i = 0; i < Math.max(topTier.length, midTier.length, lowTier.length); i++) {
        if (i < topTier.length) interleaved.push(topTier[i]);
        if (i < lowTier.length) interleaved.push(lowTier[i]);
        if (i < midTier.length) interleaved.push(midTier[i]);
      }
      reRanked = interleaved;
    } else if (diversityMode === 'low') {
      // Keep mostly sorted by score (less diversity)
      // Already sorted, no change needed
    }

    // Apply creator diversity: max 2 consecutive from same creator
    const recipeDataArray = reRanked
      .map(r => recipeMap.get(r.recipeId))
      .filter((r): r is RecipeOwner => !!r);

    const diverseIds = applyCreatorDiversityFilter(
      recipeDataArray.map(r => ({ id: r.id, user_id: r.user_id })),
      2
    );

    // Serendipity injection: at session level, include at least 1 "stretch" item
    // (lower-scored item for exploration)
    const result = diverseIds.slice(0, sessionSize);

    if (result.length < sessionSize && rankedRecipes.length > sessionSize) {
      // Add a surprise item from lower tier
      const surpriseIndex = Math.floor(rankedRecipes.length * 0.6);
      if (surpriseIndex < rankedRecipes.length && rankedRecipes[surpriseIndex]) {
        const surprise = rankedRecipes[surpriseIndex].recipeId;
        if (!result.includes(surprise)) {
          result.splice(Math.floor(result.length / 2), 0, surprise);
        }
      }
    }

    return result.slice(0, sessionSize);
  } catch (error) {
    console.error('reRankForDiversity failed:', error);
    return rankedRecipes.slice(0, sessionSize).map(r => r.recipeId);
  }
}

/**
 * Session-level sequencing strategy
 * Starts with high-confidence familiar items, then weaves in explorations
 */
export function sequenceForSession(
  rankedRecipes: RankingScore[],
  sessionSize: number = 20,
  explorationRatio: number = 0.15
): RankingScore[] {
  if (rankedRecipes.length <= sessionSize) {
    return rankedRecipes;
  }

  const result: RankingScore[] = [];
  const explorationCount = Math.ceil(sessionSize * explorationRatio);
  let explorationsAdded = 0;

  // Split into familiar (high score) and exploration (lower score)
  const familiar = rankedRecipes.slice(0, Math.ceil(rankedRecipes.length * 0.6));
  const exploration = rankedRecipes.slice(Math.ceil(rankedRecipes.length * 0.6));

  // Interleave: 2-3 familiar, then 1 exploration
  const interleavePattern = 3;
  let familiarIdx = 0;
  let explorationIdx = 0;

  for (let i = 0; i < sessionSize; i++) {
    const positionInPattern = i % (interleavePattern + 1);

    if (
      positionInPattern === interleavePattern &&
      explorationIdx < exploration.length &&
      explorationsAdded < explorationCount
    ) {
      result.push(exploration[explorationIdx++]);
      explorationsAdded++;
    } else if (familiarIdx < familiar.length) {
      result.push(familiar[familiarIdx++]);
    } else if (explorationIdx < exploration.length) {
      result.push(exploration[explorationIdx++]);
    }
  }

  return result.slice(0, sessionSize);
}

/**
 * Main endpoint: Score and rank recipe candidates
 */
export async function scoreAndRankCandidates(
  userId: UUID | undefined,
  candidateIds: UUID[],
  sessionSize: number = 20
): Promise<UUID[]> {
  if (candidateIds.length === 0) return [];

  try {
    // Get user features for personalization
    let userFeatures: UserFeatureVector | null = null;
    let diversityPreference: 'high' | 'balanced' | 'low' = 'balanced';

    if (userId) {
      userFeatures = await getUserFeatures(userId);
      if (userFeatures) {
        diversityPreference = userFeatures.diversity_preference;
      }
    }

    // Score all candidates
    const scores = await rankRecipes(userFeatures, candidateIds, Math.min(300, candidateIds.length));

    // Sequence for session (interleave familiar + exploration)
    const sequenced = sequenceForSession(scores, sessionSize * 2, 0.15);

    // Re-rank for diversity and business rules
    const finalSlate = await reRankForDiversity(sequenced, diversityPreference, sessionSize);

    return finalSlate;
  } catch (error) {
    console.error('scoreAndRankCandidates failed:', error);
    return candidateIds.slice(0, sessionSize);
  }
}
