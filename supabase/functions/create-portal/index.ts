/**
 * Create Stripe Customer Portal Session
 * Generates a portal session for users to manage their subscription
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

serve(async (req: Request) => {
  try {
    // Only accept POST requests
    if (req.method !== 'POST') {
      return new Response('Method not allowed', { status: 405 });
    }

    const { userId, returnUrl } = await req.json();

    if (!userId) {
      return new Response('Invalid request parameters', { status: 400 });
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get user's subscription to find customer ID
    const { data: entitlement, error: entitlementError } = await supabase
      .from('user_entitlements')
      .select('subscription_id')
      .eq('user_id', userId)
      .single();

    if (entitlementError || !entitlement?.subscription_id) {
      return new Response('No active subscription found', { status: 404 });
    }

    // Retrieve subscription to get customer ID
    const subscription = await stripe.subscriptions.retrieve(entitlement.subscription_id);
    const customerId = subscription.customer as string;

    if (!customerId) {
      return new Response('Customer not found', { status: 404 });
    }

    // Create portal session
    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl || `${req.headers.get('origin')}/settings/account`,
    });

    console.log(`[Portal] Created session for user ${userId}`);

    return new Response(
      JSON.stringify({
        url: session.url,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('[Portal] Error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
});

