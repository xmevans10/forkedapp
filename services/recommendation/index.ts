/**
 * Main entry point for FYP recommendation service
 * Orchestrates candidate generation, ranking, and feed delivery
 */

import { UUID } from '@types/database';
import { generateCandidates } from './recall';
import { scoreAndRankCandidates } from './ranker';
import { batchLogImpressions } from './event-logger';

/**
 * Main FYP feed generation function
 * Returns ranked recipe IDs ready for display
 */
export async function generateFYPFeed(
  userId: UUID | undefined,
  feedSize: number = 20,
  candidatePoolSize: number = 1000
): Promise<UUID[]> {
  try {
    // Step 1: Generate candidates from multiple sources
    const candidates = await generateCandidates(userId, candidatePoolSize);

    if (candidates.length === 0) {
      console.warn('No candidates generated for FYP feed');
      return [];
    }

    // Step 2: Score and rank candidates
    const rankedRecipes = await scoreAndRankCandidates(userId, candidates, feedSize);

    // Step 3: Log impressions (async, no await)
    if (userId && rankedRecipes.length > 0) {
      const impressions = rankedRecipes.map((id, index) => ({
        id,
        tab: 'foryou',
        position: index,
      }));
      batchLogImpressions(userId, impressions).catch(err =>
        console.error('Error logging impressions:', err)
      );
    }

    return rankedRecipes;
  } catch (error) {
    console.error('generateFYPFeed failed:', error);
    return [];
  }
}

/**
 * Get next page of FYP feed with pagination
 */
export async function getNextFYPPage(
  userId: UUID | undefined,
  pageSize: number = 20,
  offset: number = 0
): Promise<UUID[]> {
  // For now, this generates a fresh feed
  // In production, you'd maintain user session state and cursor-based pagination
  return generateFYPFeed(userId, pageSize, 1000);
}

export * from './features';
export * from './event-logger';
export * from './recall';
export * from './ranker';
export * from './simple-fyp';
export * from './user-interests';





