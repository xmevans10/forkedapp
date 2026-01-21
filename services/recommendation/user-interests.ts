/**
 * Lightweight user interest tracking
 * Builds preference vectors from existing user engagement data
 */

import { supabase } from '../supabase';
import { UUID } from '../../types/database';

/**
 * User interest profile based on actual engagement
 */
export interface UserInterests {
    userId: UUID;
    favoriteTags: string[];        // From liked/saved recipes
    favoriteStyles: string[];       // From cooked recipes
    favoriteDietary: string[];      // Dietary preferences from engagement
    engagedCreators: UUID[];        // Creators they interact with
    lastUpdated: Date;
}

/**
 * Simple in-memory cache (30min TTL)
 */
const interestCache = new Map<UUID, { interests: UserInterests; expiresAt: Date }>();
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

/**
 * Get user interests from their engagement history
 */
export async function getUserInterests(userId: UUID): Promise<UserInterests> {
    // Check cache first
    const cached = interestCache.get(userId);
    if (cached && cached.expiresAt > new Date()) {
        return cached.interests;
    }

    try {
        // Fetch user's engagement data in parallel
        const [likedRecipes, savedRecipes, cookedRecipes] = await Promise.all([
            fetchLikedRecipes(userId),
            fetchSavedRecipes(userId),
            fetchCookedRecipes(userId),
        ]);

        // Combine all recipes for analysis
        const allEngagedRecipes = [
            ...likedRecipes,
            ...savedRecipes,
            ...cookedRecipes,
        ];

        // Extract dietary preferences from multiple sources
        const dietaryTags: string[] = [];
        const allTitles: string[] = [];

        for (const recipe of allEngagedRecipes) {
            // 1. Add AI-generated dietary tags if present
            if (recipe.dietary_tags && recipe.dietary_tags.length > 0) {
                dietaryTags.push(...recipe.dietary_tags);
            }

            // 2. Infer dietary preferences from recipe titles as backup
            // This helps when AI didn't populate dietary_tags
            if (recipe.title) {
                allTitles.push(recipe.title);
                const inferredTags = inferDietaryTagsFromText(recipe.title);
                dietaryTags.push(...inferredTags);
            }
        }

        // Extract interests from recipes
        const interests: UserInterests = {
            userId,
            favoriteTags: extractTopItems(
                allEngagedRecipes.flatMap(r => r.dietary_tags || []),
                5
            ),
            favoriteStyles: extractTopItems(
                allEngagedRecipes.map(r => r.style).filter(Boolean),
                3
            ),
            favoriteDietary: extractTopItems(
                dietaryTags, // Now includes both AI tags + inferred tags
                3
            ),
            engagedCreators: extractTopItems(
                allEngagedRecipes.map(r => r.user_id).filter(Boolean),
                5
            ),
            lastUpdated: new Date(),
        };

        // Cache the result
        interestCache.set(userId, {
            interests,
            expiresAt: new Date(Date.now() + CACHE_TTL_MS),
        });

        return interests;
    } catch (error) {
        console.error('Error fetching user interests:', error);
        // Return empty interests on error
        return {
            userId,
            favoriteTags: [],
            favoriteStyles: [],
            favoriteDietary: [],
            engagedCreators: [],
            lastUpdated: new Date(),
        };
    }
}

/**
 * Fetch recipes the user has liked
 */
async function fetchLikedRecipes(userId: UUID) {
    const { data, error } = await supabase
        .from('likes')
        .select(`
      recipe_id,
      recipes!inner (
        id,
        user_id,
        dietary_tags,
        style
      )
    `)
        .eq('user_id', userId)
        .limit(50);

    if (error) {
        console.error('Error fetching liked recipes:', error);
        return [];
    }

    return data?.map((d: any) => d.recipes).filter(Boolean) || [];
}

/**
 * Fetch recipes the user has saved (in cookbooks)
 */
async function fetchSavedRecipes(userId: UUID) {
    const { data, error } = await supabase
        .from('cookbook_recipes')
        .select(`
      recipe_id,
      recipes!inner (
        id,
        user_id,
        dietary_tags,
        style
      )
    `)
        .eq('cookbook_id', userId) // Assuming cookbook_id references user's default cookbook
        .limit(50);

    if (error) {
        console.error('Error fetching saved recipes:', error);
        return [];
    }

    return data?.map((d: any) => d.recipes).filter(Boolean) || [];
}

/**
 * Fetch recipes the user has cooked
 */
async function fetchCookedRecipes(userId: UUID) {
    const { data, error } = await supabase
        .from('cooking_sessions')
        .select(`
      recipe_id,
      recipes!inner (
        id,
        user_id,
        dietary_tags,
        style
      )
    `)
        .eq('user_id', userId)
        .not('completed_at', 'is', null)
        .limit(50);

    if (error) {
        console.error('Error fetching cooked recipes:', error);
        return [];
    }

    return data?.map((d: any) => d.recipes).filter(Boolean) || [];
}

/**
 * Infer dietary tags from recipe title/description
 * Fallback when AI doesn't populate dietary_tags field
 */
function inferDietaryTagsFromText(text: string): string[] {
    const lowerText = text.toLowerCase();
    const tags: string[] = [];

    // Common dietary patterns
    if (/\b(vegan|plant-based)\b/i.test(lowerText)) tags.push('vegan');
    if (/\b(vegetarian|veggie|meatless)\b/i.test(lowerText)) tags.push('vegetarian');
    if (/\b(gluten-free|gf|no gluten)\b/i.test(lowerText)) tags.push('gluten-free');
    if (/\b(dairy-free|lactose-free|no dairy)\b/i.test(lowerText)) tags.push('dairy-free');
    if (/\b(keto|ketogenic|low-carb)\b/i.test(lowerText)) tags.push('keto');
    if (/\b(paleo|primal)\b/i.test(lowerText)) tags.push('paleo');
    if (/\b(pescatarian|pescetarian)\b/i.test(lowerText)) tags.push('pescatarian');
    if (/\b(whole30)\b/i.test(lowerText)) tags.push('whole30');
    if (/\b(nut-free|no nuts)\b/i.test(lowerText)) tags.push('nut-free');
    if (/\b(low-sodium|low salt)\b/i.test(lowerText)) tags.push('low-sodium');
    if (/\b(high-protein|protein-rich)\b/i.test(lowerText)) tags.push('high-protein');
    if (/\b(low-fat|fat-free)\b/i.test(lowerText)) tags.push('low-fat');

    return tags;
}

/**
 * Extract top N most frequent items from an array
 */
function extractTopItems<T>(items: T[], topN: number): T[] {
    const counts = new Map<T, number>();

    for (const item of items) {
        counts.set(item, (counts.get(item) || 0) + 1);
    }

    return Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, topN)
        .map(([item]) => item);
}

/**
 * Clear cache for a specific user (call after new engagement)
 */
export function invalidateUserInterests(userId: UUID): void {
    interestCache.delete(userId);
}

/**
 * Clear entire cache (for testing or memory management)
 */
export function clearInterestCache(): void {
    interestCache.clear();
}

/**
 * Check if user is "cold" (no engagement history)
 * Used to adjust FYP scoring weights for new/anonymous users
 */
export function isUserCold(interests: UserInterests | null): boolean {
    if (!interests) return true;
    return (
        interests.favoriteTags.length === 0 &&
        interests.favoriteStyles.length === 0 &&
        interests.engagedCreators.length === 0
    );
}
