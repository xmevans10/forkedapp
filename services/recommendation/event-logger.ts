/**
 * Event logging service for FYP algorithm training
 * Persists engagement events to the database with efficient batching
 */

import { supabase } from '../supabase';
import { UUID, EngagementEventInsert } from '@types';
import { log } from '@lib/logger';
import NetInfo from '@react-native-community/netinfo';

class EventLogger {
  private eventQueue: EngagementEventInsert[] = [];
  private flushInterval: ReturnType<typeof setInterval> | null = null;
  private maxBatchSize = 50;
  private flushIntervalMs = 30000; // 30 seconds
  private retryCount = 0;
  private maxRetries = 5;
  private isFlushing = false;

  /**
   * Initialize event logger with auto-flush
   */
  initialize() {
    // Prevent multiple initializations
    if (this.flushInterval !== null) {
      return;
    }
    this.flushInterval = setInterval(() => {
      this.flush();
    }, this.flushIntervalMs);
    log.debug('[EventLogger] Initialized with auto-flush interval', {
      intervalMs: this.flushIntervalMs,
    });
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
    if (this.isFlushing) {
      log.debug('[EventLogger] Flush already in progress, skipping');
      return;
    }

    // Check network connectivity before attempting flush
    const netInfo = await NetInfo.fetch();
    if (!netInfo.isConnected || !netInfo.isInternetReachable) {
      log.debug('[EventLogger] Skipping flush - no network connection', {
        queueSize: this.eventQueue.length,
      });
      return;
    }

    this.isFlushing = true;
    const eventsToFlush = [...this.eventQueue];
    this.eventQueue = [];

    try {
      const { error } = await supabase
        .from('engagement_events')
        .insert(eventsToFlush);

      if (error) {
        // Re-queue events on failure with retry logic
        this.eventQueue.push(...eventsToFlush);
        this.retryCount++;

        if (this.retryCount <= this.maxRetries) {
          const backoffDelay = Math.min(1000 * Math.pow(2, this.retryCount - 1), 30000);
          log.warn('[EventLogger] Flush failed, will retry', {
            error: error.message,
            retryCount: this.retryCount,
            maxRetries: this.maxRetries,
            backoffDelayMs: backoffDelay,
            eventCount: eventsToFlush.length,
          });

          // Schedule retry with exponential backoff
          setTimeout(() => {
            this.flush();
          }, backoffDelay);
        } else {
          log.error('[EventLogger] Flush failed after max retries, dropping events', {
            error: error.message,
            retryCount: this.retryCount,
            eventCount: eventsToFlush.length,
          });
          this.retryCount = 0; // Reset for next batch
        }
      } else {
        // Success - reset retry count
        this.retryCount = 0;
        log.debug('[EventLogger] Successfully flushed events', {
          eventCount: eventsToFlush.length,
        });
      }
    } catch (error) {
      // Re-queue events on exception
      this.eventQueue.push(...eventsToFlush);
      this.retryCount++;

      if (this.retryCount <= this.maxRetries) {
        const backoffDelay = Math.min(1000 * Math.pow(2, this.retryCount - 1), 30000);
        log.warn('[EventLogger] Flush exception, will retry', {
          error: error instanceof Error ? error.message : String(error),
          retryCount: this.retryCount,
          backoffDelayMs: backoffDelay,
          eventCount: eventsToFlush.length,
        });

        setTimeout(() => {
          this.flush();
        }, backoffDelay);
      } else {
        log.error('[EventLogger] Flush exception after max retries, dropping events', {
          error: error instanceof Error ? error.message : String(error),
          retryCount: this.retryCount,
          eventCount: eventsToFlush.length,
        });
        this.retryCount = 0;
      }
    } finally {
      this.isFlushing = false;
    }
  }

  /**
   * Shutdown logger and flush remaining events
   */
  async shutdown(): Promise<void> {
    try {
      // Clear interval first to prevent new flush attempts
      if (this.flushInterval) {
        clearInterval(this.flushInterval);
        this.flushInterval = null; // CRITICAL: Reset to null so initialize() can work again
      }

      // Flush remaining events
      await this.flush();
      log.debug('[EventLogger] Shutdown complete', {
        remainingEvents: this.eventQueue.length,
      });
    } catch (error) {
      log.error('[EventLogger] Error during shutdown', {
        error: error instanceof Error ? error.message : String(error),
      });
      // Ensure interval is cleared even if flush fails
      if (this.flushInterval) {
        clearInterval(this.flushInterval);
        this.flushInterval = null;
      }
      throw error;
    }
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




