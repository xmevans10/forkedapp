/**
 * Usage Analytics Service
 * Handles usage logging and cost calculation for analytics
 */

import { supabase } from './supabase';
import { logTelemetry } from '@utils/telemetry';
import * as Linking from 'expo-linking';
import type {
  UsageLog,
  UsageLogInsert,
  UsageEventType,
} from '@types/billing';


/**
 * Log usage event (recipe or image generation)
 */
export async function logUsage(
  userId: string,
  eventType: 'recipe_generated' | 'image_generated',
  metadata: {
    modelName?: string;
    inputTokens?: number;
    outputTokens?: number;
    costUsd?: number;
    [key: string]: any;
  }
): Promise<{ error: Error | null }> {
  try {
    const usageLog: UsageLogInsert = {
      user_id: userId,
      event_type: eventType,
      model_name: metadata.modelName || null,
      input_tokens: metadata.inputTokens || null,
      output_tokens: metadata.outputTokens || null,
      cost_usd: metadata.costUsd || null,
      metadata: metadata,
    };

    const { error } = await supabase
      .from('usage_logs')
      .insert([usageLog]);

    if (error) {
      throw error;
    }

    console.log(`[Billing] Logged ${eventType} for user ${userId}`);
    return { error: null };
  } catch (error) {
    console.error('[Billing] Failed to log usage:', error);
    return { error: error as Error };
  }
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

/**
 * Start Pro subscription checkout process
 * Calls Supabase Edge Function to create Stripe Checkout Session and opens hosted URL
 */
export async function startProCheckout(): Promise<void> {
  try {
    console.log('[Billing] Starting Pro checkout...');

    // Call Supabase Edge Function
    const { data, error } = await supabase.functions.invoke('stripe-checkout', {
      body: {
        planId: 'forked_pro_monthly',
      },
    });

    if (error) {
      console.error('[Billing] Edge function error:', error);
      throw new Error(error.message || 'Failed to create checkout session');
    }

    if (!data?.url) {
      console.error('[Billing] No checkout URL returned:', data);
      throw new Error('Invalid checkout response');
    }

    console.log('[Billing] Checkout session created, opening URL...');

    // Open hosted checkout URL
    const supported = await Linking.canOpenURL(data.url);
    if (!supported) {
      throw new Error('Cannot open checkout URL');
    }

    await Linking.openURL(data.url);

    console.log('[Billing] Checkout URL opened successfully');
  } catch (error) {
    console.error('[Billing] Checkout failed:', error);
    throw error instanceof Error ? error : new Error('Checkout failed');
  }
}
