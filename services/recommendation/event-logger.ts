/**
 * Event logging service for FYP algorithm training
 * Persists engagement events to the database with efficient batching
 */

import NetInfo from '@react-native-community/netinfo';
import { supabase } from '@services/supabase';
import { UUID, EngagementEventInsert } from '@types';

class EventLogger {
  private eventQueue: EngagementEventInsert[] = [];
  private flushInterval: NodeJS.Timeout | null = null;
  private maxBatchSize = 50;
  private flushIntervalMs = 30000; // 30 seconds

  /**
   * Initialize event logger with auto-flush
   */
  initialize() {
    this.flushInterval = setInterval(() => {
      this.flush();
    }, this.flushIntervalMs);
  }

  /**
   * Log a single engagement event
   */
  async log(event: EngagementEventInsert): Promise<void> {
    this.eventQueue.push(event);

    // Flush if batch is full
    if (this.eventQueue.length >= this.maxBatchSize) {
      await this.flush();
    }
  }

  /**
   * Batch log multiple events
   */
  async batchLog(events: EngagementEventInsert[]): Promise<void> {
    this.eventQueue.push(...events);

    // Flush if batch is full
    if (this.eventQueue.length >= this.maxBatchSize) {
      await this.flush();
    }
  }

  /**
   * Flush queued events to database
   */
  async flush(): Promise<void> {
    if (this.eventQueue.length === 0) return;

    const eventsToFlush = [...this.eventQueue];
    this.eventQueue = [];

    try {
      const isNetworkAvailable = await getNetworkAvailability();
      if (!isNetworkAvailable) {
        this.eventQueue.push(...eventsToFlush);
        return;
      }

      const { error } = await supabase
        .from('engagement_events')
        .insert(eventsToFlush);

      if (error) {
        console.error('Error flushing engagement events:', error);
        // Re-queue events on failure (simple retry)
        this.eventQueue.push(...eventsToFlush);
      }
    } catch (error) {
      console.error('Event logger flush failed:', error);
      this.eventQueue.push(...eventsToFlush);
    }
  }

  /**
   * Shutdown logger and flush remaining events
   */
  async shutdown(): Promise<void> {
    if (this.flushInterval) {
      clearInterval(this.flushInterval);
    }
    await this.flush();
  }
}

async function getNetworkAvailability(): Promise<boolean> {
  try {
    const state = await NetInfo.fetch();
    if (state.isConnected === false) return false;
    if (state.isInternetReachable === false) return false;
    return true;
  } catch (error) {
    return true;
  }
}

// Singleton instance
const logger = new EventLogger();

/**
 * Log impression event
 */
export async function logImpression(
  userId: UUID | null,
  recipeId: UUID,
  tab: string,
  position: number
): Promise<void> {
  await logger.log({
    user_id: userId,
    recipe_id: recipeId,
    event_type: 'impression',
    feed_tab: tab,
    feed_position: position,
    event_data: null,
    dwell_time_ms: null,
    satisfaction_rating: null,
    cook_completed_at: null,
  });
}

/**
 * Log dwell event (time spent viewing a recipe card)
 */
export async function logDwell(
  userId: UUID | null,
  recipeId: UUID,
  tab: string,
  position: number,
  dwellTimeMs: number
): Promise<void> {
  await logger.log({
    user_id: userId,
    recipe_id: recipeId,
    event_type: 'dwell',
    feed_tab: tab,
    feed_position: position,
    dwell_time_ms: dwellTimeMs,
    event_data: null,
    satisfaction_rating: null,
    cook_completed_at: null,
  });
}

/**
 * Log save event
 */
export async function logSave(userId: UUID, recipeId: UUID): Promise<void> {
  await logger.log({
    user_id: userId,
    recipe_id: recipeId,
    event_type: 'save',
    event_data: null,
    dwell_time_ms: null,
    feed_tab: null,
    feed_position: null,
    satisfaction_rating: null,
    cook_completed_at: null,
  });
}

/**
 * Log like event
 */
export async function logLike(userId: UUID, recipeId: UUID): Promise<void> {
  await logger.log({
    user_id: userId,
    recipe_id: recipeId,
    event_type: 'like',
    event_data: null,
    dwell_time_ms: null,
    feed_tab: null,
    feed_position: null,
    satisfaction_rating: null,
    cook_completed_at: null,
  });
}

/**
 * Log cook event
 */
export async function logCook(
  userId: UUID,
  recipeId: UUID,
  completedAt?: Date
): Promise<void> {
  await logger.log({
    user_id: userId,
    recipe_id: recipeId,
    event_type: 'cook',
    cook_completed_at: completedAt?.toISOString() || new Date().toISOString(),
    event_data: null,
    dwell_time_ms: null,
    feed_tab: null,
    feed_position: null,
    satisfaction_rating: null,
  });
}

/**
 * Log ingredients added to cart/grocery list
 */
export async function logCartAdd(
  userId: UUID,
  recipeId: UUID,
  ingredientCount: number,
  action: 'add_ingredients_to_cart' | 'add_ingredients_to_list'
): Promise<void> {
  await logger.log({
    user_id: userId,
    recipe_id: recipeId,
    event_type: 'cart',
    event_data: { action, ingredient_count: ingredientCount },
    dwell_time_ms: null,
    feed_tab: null,
    feed_position: null,
    satisfaction_rating: null,
    cook_completed_at: null,
  });
}

/**
 * Log satisfaction feedback
 */
export async function logFeedback(
  userId: UUID,
  recipeId: UUID,
  rating: 1 | 2 | 3 | 4 | 5,
  reason?: string,
  wouldCookAgain?: boolean
): Promise<void> {
  await logger.log({
    user_id: userId,
    recipe_id: recipeId,
    event_type: 'feedback',
    satisfaction_rating: rating,
    event_data: reason || wouldCookAgain ? { reason, would_cook_again: wouldCookAgain } : null,
    dwell_time_ms: null,
    feed_tab: null,
    feed_position: null,
    cook_completed_at: null,
  });
}

/**
 * Log hide event (user hides/dismisses a recipe)
 */
export async function logHide(userId: UUID, recipeId: UUID, reason?: string): Promise<void> {
  await logger.log({
    user_id: userId,
    recipe_id: recipeId,
    event_type: 'hide',
    event_data: reason ? { reason } : null,
    dwell_time_ms: null,
    feed_tab: null,
    feed_position: null,
    satisfaction_rating: null,
    cook_completed_at: null,
  });
}

/**
 * Log report event (user reports recipe for quality/safety)
 */
export async function logReport(
  userId: UUID,
  recipeId: UUID,
  reason: string
): Promise<void> {
  await logger.log({
    user_id: userId,
    recipe_id: recipeId,
    event_type: 'report',
    event_data: { reason },
    dwell_time_ms: null,
    feed_tab: null,
    feed_position: null,
    satisfaction_rating: null,
    cook_completed_at: null,
  });
}

/**
 * Batch log feed impressions
 */
export async function batchLogImpressions(
  userId: UUID | null,
  recipes: Array<{ id: UUID; tab: string; position: number }>
): Promise<void> {
  const events = recipes.map(r => ({
    user_id: userId,
    recipe_id: r.id,
    event_type: 'impression' as const,
    feed_tab: r.tab,
    feed_position: r.position,
    event_data: null,
    dwell_time_ms: null,
    satisfaction_rating: null,
    cook_completed_at: null,
  }));

  await logger.batchLog(events);
}

/**
 * Initialize event logger
 */
export function initializeEventLogger(): void {
  logger.initialize();
}

/**
 * Shutdown event logger
 */
export async function shutdownEventLogger(): Promise<void> {
  await logger.shutdown();
}

export { logger as eventLogger };




