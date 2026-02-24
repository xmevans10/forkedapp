/**
 * Usage Analytics Service
 * Handles usage logging and cost calculation for analytics
 */



/**
 * Log usage event (recipe or image generation)
 */
export async function logUsage(
  _userId: string,
  _eventType: 'recipe_generated' | 'image_generated',
  _metadata: {
    modelName?: string;
    inputTokens?: number;
    outputTokens?: number;
    costUsd?: number;
    [key: string]: any;
  }
): Promise<{ error: Error | null }> {
  // v1: monetization is disabled, so avoid client usage logging.
  return { error: null };

}


/**
 * Calculate estimated cost for recipe generation
 * Based on Gemini pricing: ~$0.35/1M input tokens, ~$0.53/1M output tokens
 */
export function calculateRecipeCost(inputTokens: number, outputTokens: number): number {
  const INPUT_COST_PER_MILLION = 0.35;
  const OUTPUT_COST_PER_MILLION = 0.53;
  
  const inputCost = (inputTokens / 1_000_000) * INPUT_COST_PER_MILLION;
  const outputCost = (outputTokens / 1_000_000) * OUTPUT_COST_PER_MILLION;
  
  return inputCost + outputCost;
}

/**
 * Calculate estimated cost for image generation
 * Based on Flux1.1 Pro pricing: $0.04 per request
 */
export function calculateImageCost(): number {
  return 0.04;
}

// Stripe-free monetization: checkout and portal helpers removed.
