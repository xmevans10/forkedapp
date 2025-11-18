/**
 * Stripe Webhook Handler
 * Processes Stripe subscription events and updates user entitlements
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import Stripe from 'https://esm.sh/stripe@13.6.0?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') || '', {
  apiVersion: '2023-10-16',
  httpClient: Stripe.createFetchHttpClient(),
});

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

// Price ID to tier mapping
const PRICE_TO_TIER: Record<string, string> = {
  [Deno.env.get('STRIPE_PLUS_PRICE_ID') || '']: 'plus',
  [Deno.env.get('STRIPE_PRO_PRICE_ID') || '']: 'pro',
};

// Tier quotas
const TIER_QUOTAS: Record<string, { recipes: number; images: number; unlimited_images: boolean }> = {
  free: { recipes: 10, images: 3, unlimited_images: false },
  plus: { recipes: 100, images: 30, unlimited_images: false },
  pro: { recipes: 100, images: 999999, unlimited_images: true },
};

serve(async (req: Request) => {
  try {
    const signature = req.headers.get('stripe-signature');
    if (!signature) {
      return new Response('No signature', { status: 400 });
    }

    const body = await req.text();
    const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET');

    if (!webhookSecret) {
      console.error('STRIPE_WEBHOOK_SECRET not configured');
      return new Response('Webhook secret not configured', { status: 500 });
    }

    let event: Stripe.Event;

    try {
      event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
    } catch (err) {
      console.error('Webhook signature verification failed:', err);
      return new Response(`Webhook Error: ${err.message}`, { status: 400 });
    }

    console.log(`[Stripe Webhook] Received event: ${event.type}`);

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Handle different event types
    switch (event.type) {
      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const subscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionUpsert(supabase, subscription, event.id);
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionDeleted(supabase, subscription, event.id);
        break;
      }

      case 'invoice.payment_succeeded': {
        const invoice = event.data.object as Stripe.Invoice;
        await handlePaymentSucceeded(supabase, invoice, event.id);
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        await handlePaymentFailed(supabase, invoice, event.id);
        break;
      }

      default:
        console.log(`[Stripe Webhook] Unhandled event type: ${event.type}`);
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Stripe Webhook] Error:', error);
    return new Response(`Webhook Error: ${error.message}`, { status: 500 });
  }
});

/**
 * Handle subscription created/updated
 */
async function handleSubscriptionUpsert(
  supabase: any,
  subscription: Stripe.Subscription,
  eventId: string
) {
  try {
    // Get user ID from subscription metadata
    const userId = subscription.metadata?.user_id;
    if (!userId) {
      console.error('[Stripe Webhook] No user_id in subscription metadata');
      return;
    }

    // Determine tier from price ID
    const priceId = subscription.items.data[0]?.price.id;
    const tier = PRICE_TO_TIER[priceId] || 'free';
    const quotas = TIER_QUOTAS[tier];

    // For trial users, grant full tier quotas (same as active subscription)
    // Trial status means user gets full Pro features during the 7-day trial
    const isTrialing = subscription.status === 'trialing';

    // Determine billing status based on subscription state
    let billingStatus = 'active';
    if (subscription.status === 'past_due') {
      // Check if past_due for more than 3 days (grace period)
      const pastDueDate = subscription.status_transitions?.past_due_at
        ? new Date(subscription.status_transitions.past_due_at * 1000)
        : new Date();
      const daysPastDue = (Date.now() - pastDueDate.getTime()) / (1000 * 60 * 60 * 24);

      if (daysPastDue > 3) {
        billingStatus = 'delinquent';
      } else {
        billingStatus = 'pending';
      }
    } else if (subscription.status === 'active' || subscription.status === 'trialing') {
      billingStatus = 'active';
    } else {
      billingStatus = 'pending'; // canceled, incomplete, etc.
    }

    // Update or create entitlement
    const { error: upsertError } = await supabase
      .from('user_entitlements')
      .upsert({
        user_id: userId,
        tier,
        recipes_quota: quotas.recipes,
        images_quota: quotas.images,
        unlimited_images: quotas.unlimited_images,
        subscription_id: subscription.id,
        subscription_status: subscription.status,
        billing_status: billingStatus,
        current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
        current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
        cancel_at_period_end: subscription.cancel_at_period_end || false,
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'user_id',
      });

    if (upsertError) {
      console.error('[Stripe Webhook] Failed to update entitlement:', upsertError);
      return;
    }

    // Log subscription history
    let event_type = 'updated';
    if (subscription.status === 'trialing') {
      event_type = 'trial_started';
    } else if (subscription.status === 'active') {
      // Check if this is a trial conversion by looking at previous status
      // For now, we'll log as 'subscribed' if active, 'trial_ended' will be handled separately
      event_type = 'subscribed';
    }
    
    const { error: historyError } = await supabase
      .from('subscription_history')
      .insert({
        user_id: userId,
        tier,
        event: event_type,
        stripe_event_id: eventId,
        metadata: {
          subscription_id: subscription.id,
          status: subscription.status,
          price_id: priceId,
          is_trial: isTrialing,
        },
      });

    if (historyError) {
      console.error('[Stripe Webhook] Failed to log subscription history:', historyError);
    }

    console.log(`[Stripe Webhook] Successfully updated entitlement for user ${userId} to ${tier} (status: ${subscription.status})`);
  } catch (error) {
    console.error('[Stripe Webhook] Error in handleSubscriptionUpsert:', error);
  }
}

/**
 * Handle subscription deleted (downgrade to free)
 */
async function handleSubscriptionDeleted(
  supabase: any,
  subscription: Stripe.Subscription,
  eventId: string
) {
  try {
    const userId = subscription.metadata?.user_id;
    if (!userId) {
      console.error('[Stripe Webhook] No user_id in subscription metadata');
      return;
    }

    const freeQuotas = TIER_QUOTAS.free;

    // Downgrade to free tier
    const { error: updateError } = await supabase
      .from('user_entitlements')
      .update({
        tier: 'free',
        recipes_quota: freeQuotas.recipes,
        images_quota: freeQuotas.images,
        unlimited_images: freeQuotas.unlimited_images,
        subscription_id: null,
        subscription_status: 'canceled',
        cancel_at_period_end: false,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId);

    if (updateError) {
      console.error('[Stripe Webhook] Failed to downgrade to free tier:', updateError);
      return;
    }

    // Log subscription history
    const { error: historyError } = await supabase
      .from('subscription_history')
      .insert({
        user_id: userId,
        tier: 'free',
        event: 'canceled',
        stripe_event_id: eventId,
        metadata: {
          subscription_id: subscription.id,
        },
      });

    if (historyError) {
      console.error('[Stripe Webhook] Failed to log cancellation:', historyError);
    }

    console.log(`[Stripe Webhook] Successfully downgraded user ${userId} to free tier`);
  } catch (error) {
    console.error('[Stripe Webhook] Error in handleSubscriptionDeleted:', error);
  }
}

/**
 * Handle successful payment (renewal)
 */
async function handlePaymentSucceeded(
  supabase: any,
  invoice: Stripe.Invoice,
  eventId: string
) {
  try {
    const subscriptionId = invoice.subscription as string;
    if (!subscriptionId) return;

    // Get subscription to find user
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    const userId = subscription.metadata?.user_id;
    if (!userId) return;

    // Reset billing status to active and log renewal event
    const { error: updateError } = await supabase
      .from('user_entitlements')
      .update({
        billing_status: 'active',
        subscription_status: 'active', // Ensure subscription status is also active
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId);

    if (updateError) {
      console.error('[Stripe Webhook] Failed to reset billing status:', updateError);
    }

    // Get current entitlement to determine tier
    const { data: entitlement } = await supabase
      .from('user_entitlements')
      .select('tier')
      .eq('user_id', userId)
      .single();

    if (!entitlement) return;

    // Log renewal event
    const { error: historyError } = await supabase
      .from('subscription_history')
      .insert({
        user_id: userId,
        tier: entitlement.tier,
        event: 'renewed',
        stripe_event_id: eventId,
        metadata: {
          subscription_id: subscriptionId,
          invoice_id: invoice.id,
          amount_paid: invoice.amount_paid / 100, // Convert cents to dollars
          billing_status_reset: true,
        },
      });

    if (historyError) {
      console.error('[Stripe Webhook] Failed to log renewal:', historyError);
    }

    console.log(`[Stripe Webhook] Logged renewal for user ${userId}`);
  } catch (error) {
    console.error('[Stripe Webhook] Error in handlePaymentSucceeded:', error);
  }
}

/**
 * Handle failed payment
 */
async function handlePaymentFailed(
  supabase: any,
  invoice: Stripe.Invoice,
  eventId: string
) {
  try {
    const subscriptionId = invoice.subscription as string;
    if (!subscriptionId) return;

    // Get subscription to find user
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    const userId = subscription.metadata?.user_id;
    if (!userId) return;

    // Check if this is a repeated failure - if so, downgrade and mark as delinquent
    const { data: currentEntitlement } = await supabase
      .from('user_entitlements')
      .select('tier, billing_status, subscription_status')
      .eq('user_id', userId)
      .single();

    let newTier = currentEntitlement?.tier || 'free';
    let newBillingStatus = 'delinquent';

    // If already delinquent or this is a repeat failure, downgrade to free
    if (currentEntitlement?.billing_status === 'delinquent' ||
        currentEntitlement?.subscription_status === 'past_due') {
      newTier = 'free';
      console.error(`[Stripe Webhook] Payment failure - downgrading user ${userId} to free tier`);

      // Log downgrade event
      await supabase
        .from('subscription_history')
        .insert({
          user_id: userId,
          tier: 'free',
          event: 'downgraded_payment_failure',
          stripe_event_id: eventId,
          metadata: {
            previous_tier: currentEntitlement?.tier,
            reason: 'repeated_payment_failure',
            invoice_id: invoice.id,
          },
        });
    }

    // Update subscription status and billing status
    const { error: updateError } = await supabase
      .from('user_entitlements')
      .update({
        subscription_status: 'past_due',
        billing_status: newBillingStatus,
        tier: newTier,
        recipes_quota: newTier === 'free' ? 10 : 75, // Reset quotas based on new tier
        images_quota: newTier === 'free' ? 3 : 999999,
        unlimited_images: newTier !== 'free',
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId);

    if (updateError) {
      console.error('[Stripe Webhook] Failed to update status to past_due:', updateError);
    }

    console.log(`[Stripe Webhook] Marked subscription as past_due for user ${userId}`);
  } catch (error) {
    console.error('[Stripe Webhook] Error in handlePaymentFailed:', error);
  }
}

