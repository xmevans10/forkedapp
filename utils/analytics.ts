import { logTelemetry } from './telemetry';

export interface RecipeInteractionEvent {
  recipe_id: string;
  recipe_title: string;
  user_id?: string;
  timestamp: number;
  session_id?: string;
}

export interface RecipeImpressionEvent extends RecipeInteractionEvent {
  tab: 'following' | 'foryou' | 'search' | 'cookbook';
  position: number;
  view_duration?: number;
}

export interface RecipeActionEvent extends RecipeInteractionEvent {
  action: 'like' | 'unlike' | 'save' | 'unsave' | 'share' | 'remix' | 'view' | 'cook_start' | 'cook_complete';
  metadata?: Record<string, any>;
}

export interface RecipeSearchEvent {
  query: string;
  results_count: number;
  user_id?: string;
  timestamp: number;
  filters?: Record<string, any>;
}

export interface RecipeGenerationEvent {
  prompt: string;
  style?: string;
  dietary_tags?: string[];
  servings?: number;
  user_id?: string;
  timestamp: number;
  generation_time_ms?: number;
  success: boolean;
  error_message?: string;
}

/**
 * Track recipe impressions with debouncing to avoid duplicate events
 */
export class RecipeAnalytics {
  private static impressionTimeouts = new Map<string, NodeJS.Timeout>();
  private static viewedItems = new Set<string>();
  private static sessionId = Date.now().toString();

  /**
   * Track recipe impression with debouncing
   */
  static trackImpression(event: RecipeImpressionEvent): void {
    const key = `${event.recipe_id}-${event.tab}`;
    
    // Clear existing timeout
    if (this.impressionTimeouts.has(key)) {
      clearTimeout(this.impressionTimeouts.get(key)!);
    }

    // Set new timeout for debouncing
    this.impressionTimeouts.set(key, setTimeout(() => {
      if (!this.viewedItems.has(key)) {
        this.viewedItems.add(key);
        
        logTelemetry('recipe_impression', {
          recipe_id: event.recipe_id,
          recipe_title: event.recipe_title,
          tab: event.tab,
          position: event.position,
          user_id: event.user_id,
          session_id: this.sessionId,
          timestamp: event.timestamp,
          view_duration: event.view_duration,
        });
      }
    }, 500)); // 500ms debounce
  }

  /**
   * Track recipe action (like, save, share, etc.)
   */
  static trackAction(event: RecipeActionEvent): void {
    logTelemetry('recipe_action', {
      recipe_id: event.recipe_id,
      recipe_title: event.recipe_title,
      action: event.action,
      user_id: event.user_id,
      session_id: this.sessionId,
      timestamp: event.timestamp,
      metadata: event.metadata,
    });
  }

  /**
   * Track recipe search
   */
  static trackSearch(event: RecipeSearchEvent): void {
    logTelemetry('recipe_search', {
      query: event.query,
      results_count: event.results_count,
      user_id: event.user_id,
      timestamp: event.timestamp,
      filters: event.filters,
    });
  }

  /**
   * Track recipe generation
   */
  static trackGeneration(event: RecipeGenerationEvent): void {
    logTelemetry('recipe_generation', {
      prompt: event.prompt,
      style: event.style,
      dietary_tags: event.dietary_tags,
      servings: event.servings,
      user_id: event.user_id,
      timestamp: event.timestamp,
      generation_time_ms: event.generation_time_ms,
      success: event.success,
      error_message: event.error_message,
    });
  }

  /**
   * Track cooking session start
   */
  static trackCookingStart(recipeId: string, recipeTitle: string, userId?: string): void {
    this.trackAction({
      recipe_id: recipeId,
      recipe_title: recipeTitle,
      user_id: userId,
      timestamp: Date.now(),
      action: 'cook_start',
    });
  }

  /**
   * Track cooking session completion
   */
  static trackCookingComplete(recipeId: string, recipeTitle: string, userId?: string, metadata?: Record<string, any>): void {
    this.trackAction({
      recipe_id: recipeId,
      recipe_title: recipeTitle,
      user_id: userId,
      timestamp: Date.now(),
      action: 'cook_complete',
      metadata,
    });
  }

  /**
   * Track recipe like/unlike
   */
  static trackLike(recipeId: string, recipeTitle: string, isLiked: boolean, userId?: string): void {
    this.trackAction({
      recipe_id: recipeId,
      recipe_title: recipeTitle,
      user_id: userId,
      timestamp: Date.now(),
      action: isLiked ? 'like' : 'unlike',
    });
  }

  /**
   * Track recipe save/unsave
   */
  static trackSave(recipeId: string, recipeTitle: string, isSaved: boolean, userId?: string): void {
    this.trackAction({
      recipe_id: recipeId,
      recipe_title: recipeTitle,
      user_id: userId,
      timestamp: Date.now(),
      action: isSaved ? 'save' : 'unsave',
    });
  }

  /**
   * Track recipe share
   */
  static trackShare(recipeId: string, recipeTitle: string, userId?: string, shareMethod?: string): void {
    this.trackAction({
      recipe_id: recipeId,
      recipe_title: recipeTitle,
      user_id: userId,
      timestamp: Date.now(),
      action: 'share',
      metadata: { share_method: shareMethod },
    });
  }

  /**
   * Track recipe remix
   */
  static trackRemix(originalRecipeId: string, originalRecipeTitle: string, remixPrompt: string, userId?: string): void {
    this.trackAction({
      recipe_id: originalRecipeId,
      recipe_title: originalRecipeTitle,
      user_id: userId,
      timestamp: Date.now(),
      action: 'remix',
      metadata: { remix_prompt: remixPrompt },
    });
  }

  /**
   * Track recipe view (when user opens recipe modal)
   */
  static trackView(recipeId: string, recipeTitle: string, userId?: string, source?: string): void {
    this.trackAction({
      recipe_id: recipeId,
      recipe_title: recipeTitle,
      user_id: userId,
      timestamp: Date.now(),
      action: 'view',
      metadata: { source },
    });
  }

  /**
   * Track profile view
   */
  static trackProfileView(mode: 'self' | 'public', userId: string): void {
    logTelemetry('profile_view', {
      mode,
      user_id: userId,
      timestamp: Date.now(),
    });
  }

  /**
   * Track profile edit opened
   */
  static trackProfileEditOpened(source: 'gear' | 'settings'): void {
    logTelemetry('profile_edit_opened', {
      source,
      timestamp: Date.now(),
    });
  }

  /**
   * Track profile follow/unfollow
   */
  static trackProfileFollow(userId: string, isFollowing: boolean): void {
    logTelemetry('profile_follow', {
      user_id: userId,
      is_following: isFollowing,
      timestamp: Date.now(),
    });
  }

  /**
   * Track tab change in profile
   */
  static trackTabChange(tab: 'grid' | 'liked'): void {
    logTelemetry('tab_change', {
      tab,
      timestamp: Date.now(),
    });
  }

  /**
   * Track share profile
   */
  static trackShareProfile(userId: string): void {
    logTelemetry('share_profile_tapped', {
      user_id: userId,
      timestamp: Date.now(),
    });
  }

  /**
   * Clear impression tracking (useful for tab switches)
   */
  static clearImpressionTracking(): void {
    this.impressionTimeouts.forEach(timeout => clearTimeout(timeout));
    this.impressionTimeouts.clear();
    this.viewedItems.clear();
  }

  /**
   * Get current session ID
   */
  static getSessionId(): string {
    return this.sessionId;
  }
}

/**
 * Hook for tracking recipe interactions
 */
export function useRecipeAnalytics() {
  return {
    trackImpression: RecipeAnalytics.trackImpression,
    trackAction: RecipeAnalytics.trackAction,
    trackSearch: RecipeAnalytics.trackSearch,
    trackGeneration: RecipeAnalytics.trackGeneration,
    trackCookingStart: RecipeAnalytics.trackCookingStart,
    trackCookingComplete: RecipeAnalytics.trackCookingComplete,
    trackLike: RecipeAnalytics.trackLike,
    trackSave: RecipeAnalytics.trackSave,
    trackShare: RecipeAnalytics.trackShare,
    trackRemix: RecipeAnalytics.trackRemix,
    trackView: RecipeAnalytics.trackView,
    trackProfileView: RecipeAnalytics.trackProfileView,
    trackProfileEditOpened: RecipeAnalytics.trackProfileEditOpened,
    trackProfileFollow: RecipeAnalytics.trackProfileFollow,
    trackTabChange: RecipeAnalytics.trackTabChange,
    trackShareProfile: RecipeAnalytics.trackShareProfile,
    clearImpressionTracking: RecipeAnalytics.clearImpressionTracking,
    getSessionId: RecipeAnalytics.getSessionId,
  };
}
