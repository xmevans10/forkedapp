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

export interface DraftsManagementEvent {
  action: 'filter_applied' | 'search_used' | 'sort_changed' | 'selection_mode_enabled' | 'bulk_delete' | 'bulk_publish';
  user_id?: string;
  timestamp: number;
  metadata?: {
    filters_count?: number;
    selected_count?: number;
    total_drafts?: number;
    sort_by?: string;
    search_query?: string;
    dietary_tags?: string[];
    difficulty?: string[];
    style?: string[];
  };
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

export interface CookingSessionStartEvent {
  recipe_id: string;
  origin: string;
  total_steps: number;
  user_id?: string;
  timestamp: number;
}

export interface CookingStepChangeEvent {
  recipe_id: string;
  step_number: number;
  direction: 'forward' | 'backward';
  user_id?: string;
  timestamp: number;
}

export interface CookingStepCompleteEvent {
  recipe_id: string;
  step_number: number;
  time_spent_ms: number;
  user_id?: string;
  timestamp: number;
}

export interface CookingSessionCompleteEvent {
  recipe_id: string;
  duration_ms: number;
  steps_completed: number;
  total_steps: number;
  user_id?: string;
  timestamp: number;
}

export interface CookingSessionExitEvent {
  recipe_id: string;
  completion_percentage: number;
  steps_completed: number;
  total_steps: number;
  user_id?: string;
  timestamp: number;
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
   * Track cooking session start
   */
  static trackCookingSessionStart(event: CookingSessionStartEvent): void {
    logTelemetry('cook_session_start', {
      recipe_id: event.recipe_id,
      origin: event.origin,
      total_steps: event.total_steps,
      user_id: event.user_id,
      session_id: this.sessionId,
      timestamp: event.timestamp,
    });
  }

  /**
   * Track cooking step change
   */
  static trackCookingStepChange(event: CookingStepChangeEvent): void {
    logTelemetry('cook_step_changed', {
      recipe_id: event.recipe_id,
      step_number: event.step_number,
      direction: event.direction,
      user_id: event.user_id,
      session_id: this.sessionId,
      timestamp: event.timestamp,
    });
  }

  /**
   * Track cooking step completion
   */
  static trackCookingStepComplete(event: CookingStepCompleteEvent): void {
    logTelemetry('cook_step_completed', {
      recipe_id: event.recipe_id,
      step_number: event.step_number,
      time_spent_ms: event.time_spent_ms,
      user_id: event.user_id,
      session_id: this.sessionId,
      timestamp: event.timestamp,
    });
  }

  /**
   * Track cooking session completion
   */
  static trackCookingSessionComplete(event: CookingSessionCompleteEvent): void {
    logTelemetry('cook_session_complete', {
      recipe_id: event.recipe_id,
      duration_ms: event.duration_ms,
      steps_completed: event.steps_completed,
      total_steps: event.total_steps,
      user_id: event.user_id,
      session_id: this.sessionId,
      timestamp: event.timestamp,
    });
  }

  /**
   * Track cooking session exit
   */
  static trackCookingSessionExit(event: CookingSessionExitEvent): void {
    logTelemetry('cook_session_exit', {
      recipe_id: event.recipe_id,
      completion_percentage: event.completion_percentage,
      steps_completed: event.steps_completed,
      total_steps: event.total_steps,
      user_id: event.user_id,
      session_id: this.sessionId,
      timestamp: event.timestamp,
    });
  }

  /**
   * Get current session ID
   */
  static getSessionId(): string {
    return this.sessionId;
  }

  /**
   * Track drafts management actions
   */
  static trackDraftsManagement(event: DraftsManagementEvent) {
    logTelemetry(`drafts_${event.action}`, {
      user_id: event.user_id,
      session_id: this.sessionId,
      timestamp: event.timestamp,
      ...event.metadata,
    });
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
    trackCookingSessionStart: RecipeAnalytics.trackCookingSessionStart,
    trackCookingStepChange: RecipeAnalytics.trackCookingStepChange,
    trackCookingStepComplete: RecipeAnalytics.trackCookingStepComplete,
    trackCookingSessionComplete: RecipeAnalytics.trackCookingSessionComplete,
    trackCookingSessionExit: RecipeAnalytics.trackCookingSessionExit,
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
    trackDraftsManagement: RecipeAnalytics.trackDraftsManagement,
    clearImpressionTracking: RecipeAnalytics.clearImpressionTracking,
    getSessionId: RecipeAnalytics.getSessionId,
  };
}
