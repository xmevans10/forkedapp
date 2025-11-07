/**
 * Create Stripe Checkout Session
 * Creates a checkout session for user to subscribe to Plus or Pro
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

const PRICE_IDS: Record<string, string> = {
  plus: Deno.env.get('STRIPE_PLUS_PRICE_ID') || '',
  pro: Deno.env.get('STRIPE_PRO_PRICE_ID') || '',
};

serve(async (req: Request) => {
  try {
    // Only accept POST requests
    if (req.method !== 'POST') {
      return new Response('Method not allowed', { status: 405 });
    }

    const { userId, tier, successUrl, cancelUrl } = await req.json();

    if (!userId || !tier || !['plus', 'pro'].includes(tier)) {
      return new Response('Invalid request parameters', { status: 400 });
    }

    const priceId = PRICE_IDS[tier];
    if (!priceId) {
      return new Response(`No price ID configured for tier: ${tier}`, { status: 500 });
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get user email from Supabase
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('id', userId)
      .single();

    if (userError || !user) {
      return new Response('User not found', { status: 404 });
    }

    // Get Supabase auth user for email
    const { data: authData, error: authError } = await supabase.auth.admin.getUserById(userId);
    
    if (authError || !authData.user?.email) {
      return new Response('User email not found', { status: 404 });
    }

    const email = authData.user.email;

    // Check if customer already exists
    let customerId: string | undefined;
    
    const { data: existingEntitlement } = await supabase
      .from('user_entitlements')
      .select('subscription_id')
      .eq('user_id', userId)
      .single();

    if (existingEntitlement?.subscription_id) {
      try {
        const existingSubscription = await stripe.subscriptions.retrieve(
          existingEntitlement.subscription_id
        );
        customerId = existingSubscription.customer as string;
      } catch (err) {
        console.log('[Checkout] Existing subscription not found, will create new customer');
      }
    }

    // Create customer if doesn't exist
    if (!customerId) {
      const customer = await stripe.customers.create({
        email,
        metadata: {
          user_id: userId,
        },
      });
      customerId = customer.id;
    }

    // Create checkout session with 7-day free trial
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      success_url: successUrl || `${req.headers.get('origin')}/settings/account?payment=success`,
      cancel_url: cancelUrl || `${req.headers.get('origin')}/settings/account?payment=canceled`,
      subscription_data: {
        trial_period_days: 7,
        metadata: {
          user_id: userId,
        },
      },
      metadata: {
        user_id: userId,
      },
    });

    console.log(`[Checkout] Created session ${session.id} for user ${userId}`);

    return new Response(
      JSON.stringify({
        url: session.url,
        session_id: session.id,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('[Checkout] Error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
});

