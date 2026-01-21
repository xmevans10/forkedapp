/**
 * Lightweight FYP (For You Page) algorithm
 * Simple single-pass scoring with time-of-day bias and user interest matching
 */

import { supabase } from '../supabase';
import { UUID } from '../../types/database';
import { getUserInterests, UserInterests, isUserCold } from './user-interests';

interface ScoredRecipe {
    id: UUID;
    score: number;
    breakdown: {
        engagement: number;
        recency: number;
        mealMatch: number;
        popularity: number;
        diversity: number;
    };
}

/**
 * Get time-of-day meal bias based on user's current hour
 */
export function getMealTypeBoost(currentHour: number): Map<string, number> {
    const boosts = new Map<string, number>();

    // Morning (5am-11am): Breakfast
    if (currentHour >= 5 && currentHour < 11) {
        boosts.set('breakfast', 2.0);
        boosts.set('brunch', 1.5);
        return boosts;
    }

    // Lunch (11am-3pm)
    if (currentHour >= 11 && currentHour < 15) {
        boosts.set('lunch', 2.0);
        boosts.set('brunch', 1.3);
        return boosts;
    }

    // Dinner (5pm-10pm)
    if (currentHour >= 17 && currentHour < 22) {
        boosts.set('dinner', 2.0);
        boosts.set('supper', 1.5);
        return boosts;
    }

    // Late night (10pm-5am): Snacks/Desserts
    if (currentHour >= 22 || currentHour < 5) {
        boosts.set('snack', 1.8);
        boosts.set('dessert', 1.8);
        return boosts;
    }

    // Afternoon snack time (3pm-5pm)
    boosts.set('snack', 1.5);
    boosts.set('dessert', 1.3);
    return boosts;
}

/**
 * Infer meal type from recipe title and tags
 */
export function inferMealType(recipe: any): string[] {
    const mealTypes: string[] = [];
    const titleLower = (recipe.title || '').toLowerCase();
    const tags = recipe.dietary_tags || [];

    // Check title for meal keywords
    if (/(breakfast|pancake|waffle|oatmeal|cereal|bagel|toast|egg)/i.test(titleLower)) {
        mealTypes.push('breakfast');
    }
    if (/(lunch|sandwich|salad|wrap|bowl)/i.test(titleLower)) {
        mealTypes.push('lunch');
    }
    if (/(dinner|supper|steak|roast|casserole|pasta|curry)/i.test(titleLower)) {
        mealTypes.push('dinner');
    }
    if (/(snack|appetizer|dip|chip|nacho)/i.test(titleLower)) {
        mealTypes.push('snack');
    }
    if (/(dessert|cake|cookie|pie|brownie|ice cream|pudding)/i.test(titleLower)) {
        mealTypes.push('dessert');
    }
    if (/(brunch)/i.test(titleLower)) {
        mealTypes.push('brunch');
    }

    // Check tags
    for (const tag of tags) {
        const tagLower = tag.toLowerCase();
        if (tagLower.includes('breakfast')) mealTypes.push('breakfast');
        if (tagLower.includes('lunch')) mealTypes.push('lunch');
        if (tagLower.includes('dinner')) mealTypes.push('dinner');
        if (tagLower.includes('snack')) mealTypes.push('snack');
        if (tagLower.includes('dessert')) mealTypes.push('dessert');
    }

    // Default to lunch/dinner if nothing specific
    if (mealTypes.length === 0) {
        mealTypes.push('lunch', 'dinner');
    }

    return [...new Set(mealTypes)]; // Remove duplicates
}

/**
 * Score a recipe based on user engagement history
 */
function scoreEngagement(recipe: any, userInterests: UserInterests | null): number {
    if (!userInterests) return 0.3; // Default score for anonymous users

    let score = 0;

    // Check if recipe is from an engaged creator (40% of engagement score)
    if (userInterests.engagedCreators.includes(recipe.user_id)) {
        score += 0.4;
    }

    // Check style match (30% of engagement score)
    if (recipe.style && userInterests.favoriteStyles.includes(recipe.style)) {
        score += 0.3;
    }

    // Check tag overlap (30% of engagement score)
    const recipeTags = recipe.dietary_tags || [];
    const tagOverlap = recipeTags.filter((tag: string) =>
        userInterests.favoriteTags.includes(tag)
    ).length;

    if (tagOverlap > 0) {
        score += Math.min(0.3, tagOverlap * 0.1);
    }

    return Math.min(1.0, score);
}

/**
 * Score recipe recency (newer = higher score)
 */
function scoreRecency(recipe: any): number {
    const createdAt = new Date(recipe.created_at);
    const ageHours = (Date.now() - createdAt.getTime()) / (1000 * 60 * 60);

    // Exponential decay with 7-day half-life
    const halfLifeHours = 7 * 24;
    return Math.exp(-ageHours / halfLifeHours);
}

/**
 * Score recipe popularity using cached engagement counts
 * Uses log scale to prevent runaway popular items from dominating
 */
function scorePopularity(recipe: any): number {
    const likes = recipe.cached_likes_count || 0;
    // Log scale: 1 like = 0.1, 10 likes = 0.33, 100 likes = 0.67, 1000 likes = 1.0
    return Math.min(1.0, Math.log10(likes + 1) / 3);
}

/**
 * Score meal type match based on time of day
 */
export function scoreMealMatch(recipe: any, mealBoosts: Map<string, number>): number {
    const mealTypes = inferMealType(recipe);

    let maxBoost = 1.0; // Default (no boost)
    for (const mealType of mealTypes) {
        const boost = mealBoosts.get(mealType);
        if (boost && boost > maxBoost) {
            maxBoost = boost;
        }
    }

    return maxBoost;
}

/**
 * Main lightweight FYP feed generation
 */
export async function getSimpleFYPFeed(
    userId: UUID | undefined,
    limit: number = 20,
    currentHour?: number
): Promise<UUID[]> {
    try {
        // Get user interests if logged in
        let userInterests: UserInterests | null = null;
        if (userId) {
            userInterests = await getUserInterests(userId);
        }

        // Get current hour for meal bias (use provided or calculate from system time)
        const hour = currentHour ?? new Date().getHours();
        const mealBoosts = getMealTypeBoost(hour);

        // Fetch candidate recipes (recent public recipes with popularity data)
        const { data: recipes, error } = await supabase
            .from('recipes')
            .select(`
        id,
        user_id,
        title,
        dietary_tags,
        style,
        created_at,
        cached_likes_count
      `)
            .eq('is_public', true)
            .order('created_at', { ascending: false })
            .limit(150); // Fetch 150 candidates for better diversity

        if (error) {
            console.error('Error fetching recipes for FYP:', error);
            return [];
        }

        if (!recipes || recipes.length === 0) {
            return [];
        }

        // Detect cold start users (no engagement history)
        const isCold = isUserCold(userInterests);

        // Score all recipes with adaptive weights
        const scoredRecipes: ScoredRecipe[] = recipes.map((recipe: any) => {
            const engagementScore = scoreEngagement(recipe, userInterests);
            const recencyScore = scoreRecency(recipe);
            const mealMatchScore = scoreMealMatch(recipe, mealBoosts);
            const popularityScore = scorePopularity(recipe);

            // Adaptive weights based on user state:
            // - Cold users: lean heavily on popularity + recency (no engagement history)
            // - Engaged users: prioritize personalization, small popularity boost
            let totalScore: number;
            if (isCold) {
                // Cold start: popularity 40%, recency 30%, meal match 20%, diversity 10%
                totalScore = (
                    0.40 * popularityScore +
                    0.30 * recencyScore +
                    0.20 * (mealMatchScore - 1.0) +
                    0.10 * 0.5
                );
            } else {
                // Engaged user: engagement 35%, recency 25%, meal 15%, popularity 15%, diversity 10%
                totalScore = (
                    0.35 * engagementScore +
                    0.25 * recencyScore +
                    0.15 * (mealMatchScore - 1.0) +
                    0.15 * popularityScore +
                    0.10 * 0.5
                );
            }

            return {
                id: recipe.id,
                score: totalScore,
                breakdown: {
                    engagement: engagementScore,
                    recency: recencyScore,
                    mealMatch: mealMatchScore,
                    popularity: popularityScore,
                    diversity: 0.5,
                },
            };
        });

        // Sort by score (descending)
        scoredRecipes.sort((a, b) => b.score - a.score);

        // Apply diversity: avoid too many from same creator
        const diversifiedResults = applyCreatorDiversity(
            scoredRecipes.map(s => s.id),
            recipes,
            limit
        );

        return diversifiedResults;
    } catch (error) {
        console.error('getSimpleFYPFeed failed:', error);
        return [];
    }
}

/**
 * Apply creator diversity constraint: max 2 consecutive from same creator
 */
function applyCreatorDiversity(
    rankedIds: UUID[],
    recipes: any[],
    limit: number
): UUID[] {
    const idToRecipe = new Map(recipes.map((r: any) => [r.id, r]));
    const result: UUID[] = [];
    let lastCreatorId: UUID | null = null;
    let consecutiveCount = 0;

    for (const id of rankedIds) {
        if (result.length >= limit) break;

        const recipe = idToRecipe.get(id);
        if (!recipe) continue;

        const creatorId = recipe.user_id;

        // Check if same creator as last
        if (creatorId === lastCreatorId) {
            consecutiveCount++;
            // Skip if already have 2 consecutive from this creator
            if (consecutiveCount >= 2) {
                continue;
            }
        } else {
            consecutiveCount = 1;
            lastCreatorId = creatorId;
        }

        result.push(id);
    }

    return result;
}

/**
 * Helper: Get current hour in a specific timezone (for future use)
 */
export function getCurrentHourInTimezone(timezone: string): number {
    try {
        const now = new Date();
        const formatter = new Intl.DateTimeFormat('en-US', {
            timeZone: timezone,
            hour: 'numeric',
            hour12: false,
        });
        const hourStr = formatter.format(now);
        return parseInt(hourStr, 10);
    } catch (error) {
        console.error('Error getting timezone hour:', error);
        return new Date().getHours(); // Fallback to system time
    }
}
