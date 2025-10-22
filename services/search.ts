import { supabase } from './supabase';
import type { GeneratedRecipe } from './recipeGeneration';

export interface RecipeWithEngagement {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  style: string | null;
  dietary_tags: string[];
  prep_time: number | null;
  cook_time: number | null;
  servings: number | null;
  created_at: string;
  author_username: string;
  author_display_name: string | null;
  author_avatar_url: string | null;
  likes_count: number;
  is_liked: boolean;
  is_saved: boolean;
}

export interface SearchParams {
  query: string;
  userId?: string;
  dietaryTags?: string[];
  style?: string;
  limit?: number;
  offset?: number;
}

/**
 * Search recipes using Supabase's full-text search
 * Returns recipes sorted by relevance and popularity
 */
export async function searchRecipes(params: SearchParams): Promise<{ data: RecipeWithEngagement[] | null; error: any }> {
  try {
    const { data, error } = await supabase.rpc('search_recipes', {
      p_query: params.query || null,
      p_dietary_tags: params.dietaryTags || null,
      p_style: params.style || null,
      p_user_id: params.userId || null,
      p_limit: params.limit || 20,
      p_offset: params.offset || 0,
    });

    return { data, error };
  } catch (error) {
    console.error('Error searching recipes:', error);
    return { data: null, error };
  }
}

/**
 * Search local recipes (for cookbook) using client-side filtering
 * Searches title, description, style, and ingredients
 */
export function searchLocalRecipes(recipes: GeneratedRecipe[], query: string): GeneratedRecipe[] {
  if (!query.trim()) {
    return recipes;
  }

  const lowerQuery = query.toLowerCase().trim();
  
  return recipes.filter(recipe => {
    return (
      recipe.title?.toLowerCase().includes(lowerQuery) ||
      recipe.description?.toLowerCase().includes(lowerQuery) ||
      recipe.style?.toLowerCase().includes(lowerQuery) ||
      recipe.ingredients?.some(ing => 
        ing.name?.toLowerCase().includes(lowerQuery) ||
        ing.item?.toLowerCase().includes(lowerQuery)
      )
    );
  });
}

/**
 * Debounce function for search input
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout;
  
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}
