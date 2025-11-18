/**
 * Database types for Supabase tables
 * Auto-generated from schema, keep in sync with migrations
 */

import { z } from 'zod';

export type UUID = string;
export type Timestamp = string;

// User profile with FYP personalization fields
export interface User {
  id: UUID;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  cover_url: string | null;
  bio: string | null;
  has_completed_onboarding: boolean;
  dietary_preferences: string[];
  interests: string[];
  // FYP personalization
  allergens: string[];
  skill_level: 'beginner' | 'intermediate' | 'advanced';
  price_sensitivity: 'budget' | 'moderate' | 'premium';
  home_locale: string | null;
  preferred_time_of_day: string[];
  portion_size_preference: string | null;
  last_username_change_at: Timestamp | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface UserInsert extends Omit<User, 'created_at' | 'updated_at'> {}
export interface UserUpdate extends Partial<Omit<User, 'id' | 'created_at' | 'updated_at'>> {}
export interface UserOnboardingUpdate {
  has_completed_onboarding?: boolean;
  dietary_preferences?: string[];
  interests?: string[];
  username?: string;
  display_name?: string;
  avatar_url?: string;
}

// Recipe
export interface Recipe {
  id: UUID;
  user_id: UUID;
  title: string;
  prompt: string;
  description: string | null;
  caption: string | null;
  image_url: string | null;
  ingredients: Ingredient[];
  steps: RecipeStep[];
  style: string | null;
  dietary_tags: string[];
  difficulty: 'easy' | 'medium' | 'hard' | null;
  prep_time: number | null;
  cook_time: number | null;
  servings: number | null;
  meal_type: string | null;
  spice_level: string | null;
  course_type: string | null;
  custom_tags: string[];
  is_public: boolean;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface Ingredient {
  name: string;
  amount: string;
  unit?: string;
}

export interface RecipeStep {
  step: number;
  instruction: string;
  duration?: number; // in minutes
}

export interface RecipeInsert extends Omit<Recipe, 'id' | 'created_at' | 'updated_at'> {}
export interface RecipeUpdate extends Partial<Omit<Recipe, 'id' | 'user_id' | 'created_at' | 'updated_at'>> {}

// Recipe with author info and counts (from get_recipe_feed function)
export interface RecipeFeedItem {
  id: UUID;
  user_id: UUID;
  title: string;
  description: string | null;
  image_url: string | null;
  style: string | null;
  dietary_tags: string[];
  difficulty: 'easy' | 'medium' | 'hard' | null;
  prep_time: number | null;
  cook_time: number | null;
  servings: number | null;
  created_at: Timestamp;
  author_username: string;
  author_display_name: string | null;
  author_avatar_url: string | null;
  likes_count: number;
  remixes_count: number;
  is_liked: boolean;
  is_saved: boolean;
  remixed_from_id: UUID | null;
  remixed_from_title: string | null;
}

// Like
export interface Like {
  id: UUID;
  user_id: UUID;
  recipe_id: UUID;
  created_at: Timestamp;
}

export interface LikeInsert extends Omit<Like, 'id' | 'created_at'> {}

// Save/Bookmark
export interface Save {
  id: UUID;
  user_id: UUID;
  recipe_id: UUID;
  created_at: Timestamp;
}

export interface SaveInsert extends Omit<Save, 'id' | 'created_at'> {}

// Follow
export interface Follow {
  id: UUID;
  follower_id: UUID;
  following_id: UUID;
  created_at: Timestamp;
}

export interface FollowInsert extends Omit<Follow, 'id' | 'created_at'> {}

// Remix
export interface Remix {
  id: UUID;
  original_recipe_id: UUID;
  remixed_recipe_id: UUID;
  created_at: Timestamp;
}

export interface RemixInsert extends Omit<Remix, 'id' | 'created_at'> {}

// Comment
export interface Comment {
  id: UUID;
  recipe_id: UUID;
  user_id: UUID;
  comment_text: string;
  parent_comment_id?: UUID | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface CommentInsert extends Omit<Comment, 'id' | 'created_at' | 'updated_at'> {}

// Comment with author info (from get_recipe_comments function)
export interface CommentWithAuthor {
  id: UUID;
  recipe_id: UUID;
  user_id: UUID;
  parent_comment_id?: UUID | null;
  comment_text: string;
  created_at: Timestamp;
  author_username: string;
  author_display_name: string | null;
  author_avatar_url: string | null;
  likes_count?: number;
  is_liked?: boolean;
  replies?: CommentWithAuthor[];
}

// Comment like
export interface CommentLike {
  id: UUID;
  comment_id: UUID;
  user_id: UUID;
  created_at: Timestamp;
}

// Comment mention
export interface CommentMention {
  id: UUID;
  comment_id: UUID;
  mentioned_user_id: UUID;
  created_at: Timestamp;
}

// Review
export interface Review {
  id: UUID;
  recipe_id: UUID;
  user_id: UUID;
  rating: number;
  difficulty: 'easy' | 'medium' | 'hard';
  comment_text: string;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface ReviewInsert extends Omit<Review, 'id' | 'created_at' | 'updated_at'> {}

// Review with author info (from get_recipe_reviews function)
export interface ReviewWithAuthor {
  id: UUID;
  recipe_id: UUID;
  user_id: UUID;
  rating: number;
  difficulty: 'easy' | 'medium' | 'hard';
  comment_text: string;
  created_at: Timestamp;
  author_username: string;
  author_display_name: string | null;
  author_avatar_url: string | null;
}

// Review summary (from get_recipe_reviews_summary function)
export interface ReviewSummary {
  total_reviews: number;
  average_rating: number;
}

// User statistics (from get_user_stats function)
export interface UserStats {
  recipes_count: number;
  followers_count: number;
  following_count: number;
  total_likes_received: number;
}

// Search filters
export interface RecipeSearchFilters {
  query?: string;
  dietary_tags?: string[];
  style?: string;
  limit?: number;
  offset?: number;
}

// Database function responses
export interface RecipeSearchResult {
  id: UUID;
  user_id: UUID;
  title: string;
  description: string | null;
  image_url: string | null;
  style: string | null;
  dietary_tags: string[];
  difficulty: 'easy' | 'medium' | 'hard' | null;
  prep_time: number | null;
  cook_time: number | null;
  servings: number | null;
  created_at: Timestamp;
  author_username: string;
  author_display_name: string | null;
  author_avatar_url: string | null;
  likes_count: number;
  is_liked: boolean;
  is_saved: boolean;
}

export interface SavedRecipe {
  id: UUID;
  user_id: UUID;
  title: string;
  description: string | null;
  image_url: string | null;
  style: string | null;
  dietary_tags: string[];
  created_at: Timestamp;
  saved_at: Timestamp;
  author_username: string;
  author_display_name: string | null;
  author_avatar_url: string | null;
}

// Notification types
export type NotificationType = 'follow' | 'like' | 'fork' | 'comment';

export interface Notification {
  id: UUID;
  user_id: UUID;
  actor_id: UUID;
  type: NotificationType;
  recipe_id: UUID | null;
  message: string;
  is_read: boolean;
  created_at: Timestamp;
}

export interface NotificationWithDetails extends Notification {
  actor_username: string;
  actor_display_name: string | null;
  actor_avatar_url: string | null;
  recipe_title: string | null;
}

export interface NotificationInsert extends Omit<Notification, 'id' | 'created_at'> {}

// Dietary restriction options
export const DIETARY_TAGS = [
  'vegan',
  'vegetarian',
  'gluten-free',
  'dairy-free',
  'nut-free',
  'keto',
  'paleo',
  'low-carb',
  'high-protein',
  'halal',
  'kosher',
] as const;

export type DietaryTag = typeof DIETARY_TAGS[number];

// Cuisine/style options
export const CUISINE_STYLES = [
  'italian',
  'mexican',
  'chinese',
  'japanese',
  'indian',
  'thai',
  'french',
  'greek',
  'mediterranean',
  'american',
  'korean',
  'vietnamese',
  'middle-eastern',
  'african',
  'caribbean',
  'fusion',
] as const;

export type CuisineStyle = typeof CUISINE_STYLES[number];

// Meal type options
export const MEAL_TYPES = [
  'breakfast',
  'lunch',
  'dinner',
  'snack',
] as const;

export type MealType = typeof MEAL_TYPES[number];

// Spice level options
export const SPICE_LEVELS = [
  'mild',
  'medium',
  'hot',
] as const;

export type SpiceLevel = typeof SPICE_LEVELS[number];

// Course type options
export const COURSE_TYPES = [
  'appetizer',
  'main',
  'dessert',
  'side',
] as const;

export type CourseType = typeof COURSE_TYPES[number];

// ============================================================
// CANONICAL RECIPE SCHEMA (Data Quality Remediation)
// ============================================================

/**
 * Canonical difficulty type - single source of truth across UI and data
 * Uses string literals to match database storage and Supabase types
 */
export const RECIPE_DIFFICULTY_LEVELS = ['easy', 'medium', 'hard'] as const;
export type RecipeDifficulty = typeof RECIPE_DIFFICULTY_LEVELS[number];

// Mapping for UI display
export const DIFFICULTY_LABELS: Record<RecipeDifficulty, string> = {
  easy: 'Easy',
  medium: 'Intermediate',
  hard: 'Advanced',
};

// Helper to validate difficulty
export function isValidDifficulty(value: any): value is RecipeDifficulty {
  return RECIPE_DIFFICULTY_LEVELS.includes(value);
}

/**
 * Canonical Recipe type - single source of truth for recipe data structure
 * Used across local storage, DB persistence, and UI rendering
 */
export interface CanonicalRecipe {
  // Identity
  id?: string;
  temp_id?: string;
  db_id?: string;
  
  // Core fields
  title: string;
  description: string;
  prompt: string;
  caption?: string;
  
  // Arrays (NEVER null - use empty arrays instead)
  ingredients: Array<{ name: string; amount: string; unit?: string }>;
  steps: string[];
  dietaryTags: string[];
  
  // Optional metadata
  imageUrl?: string;
  style?: string;
  difficulty?: RecipeDifficulty;
  prepTime?: number;
  cookTime?: number;
  servings?: number;
  mealType?: string;
  spiceLevel?: string;
  courseType?: string;
  customTags?: string[];
  
  // Sync state
  sync_state?: 'pending' | 'synced' | 'error';
  is_public?: boolean;
}

/**
 * Zod schema for runtime validation
 * Coerces null values to appropriate defaults
 */
export const RecipeSchema = z.object({
  id: z.string().optional(),
  temp_id: z.string().optional(),
  db_id: z.string().optional(),
  
  title: z.string().min(1).max(200),
  description: z.string().max(200).default(''),
  prompt: z.string().min(1).max(500),
  caption: z.string().max(200).optional(),
  
  // Coerce null to empty array for defensive programming
  ingredients: z.array(z.object({
    name: z.string(),
    amount: z.string(),
    unit: z.string().optional(),
  })).default([]),
  steps: z.array(z.string()).default([]),
  dietaryTags: z.array(z.string()).default([]),
  
  imageUrl: z.string().nullable().optional(),
  style: z.string().optional(),
  difficulty: z.enum(RECIPE_DIFFICULTY_LEVELS).optional(),
  prepTime: z.number().optional(),
  cookTime: z.number().optional(),
  servings: z.number().optional(),
  mealType: z.string().optional(),
  spiceLevel: z.string().optional(),
  courseType: z.string().optional(),
  customTags: z.array(z.string()).default([]),
  
  sync_state: z.enum(['pending', 'synced', 'error']).optional(),
  is_public: z.boolean().optional(),
});

export type ValidatedRecipe = z.infer<typeof RecipeSchema>;

// Recipe Session for cooking mode persistence
export interface RecipeSession {
  id: UUID;
  user_id: UUID;
  recipe_id: UUID;
  current_step: number;
  completed_steps: number[]; // JSONB array of completed step indices
  started_at: Timestamp;
  completed_at: Timestamp | null;
  duration: number | null; // Duration in seconds
  origin: string | null; // Where the session was started from
  created_at: Timestamp;
  updated_at: Timestamp;
}

// NEW: Creator quality metrics
export interface CreatorQuality {
  id: UUID;
  creator_id: UUID;
  avg_save_rate: number;
  avg_remix_rate: number;
  avg_engagement_rate: number;
  report_rate: number;
  average_report_resolution_days: number | null;
  originality_score: number;
  repost_count: number;
  recipes_count: number;
  followers_count: number;
  retention_rate: number;
  is_verified: boolean;
  banned_until: Timestamp | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

// NEW: Engagement events for FYP training
export interface EngagementEvent {
  id: UUID;
  user_id: UUID | null;
  recipe_id: UUID | null;
  event_type: 'impression' | 'dwell' | 'save' | 'like' | 'cook' | 'cart' | 'feedback' | 'hide' | 'report';
  event_data: Record<string, any> | null;
  dwell_time_ms: number | null;
  feed_position: number | null;
  feed_tab: string | null;
  satisfaction_rating: 1 | 2 | 3 | 4 | 5 | null;
  cook_completed_at: Timestamp | null;
  created_at: Timestamp;
}

export interface EngagementEventInsert extends Omit<EngagementEvent, 'id' | 'created_at'> {}

// NEW: User preferences and controls
export interface UserPreferences {
  id: UUID;
  user_id: UUID;
  muted_ingredients: string[];
  muted_cuisines: string[];
  muted_creators: UUID[];
  blocked_recipes: UUID[];
  exploration_mode_enabled: boolean;
  diversity_preference: 'high' | 'balanced' | 'low';
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface UserPreferencesInsert extends Omit<UserPreferences, 'id' | 'created_at' | 'updated_at'> {}
export interface UserPreferencesUpdate extends Partial<Omit<UserPreferences, 'id' | 'user_id' | 'created_at' | 'updated_at'>> {}

// Extended Recipe type with quality signals
export interface RecipeWithQuality extends Recipe {
  health_score: number;
  seasonality: string | null;
  ingredient_count: number | null;
  required_equipment: string[];
  claimed_cook_time: number | null;
  cached_likes_count: number;
  cached_remixes_count: number;
  cached_saves_count: number;
  cached_views_count: number;
  report_count: number;
  safety_flags: string[];
  originality_score: number;
}

