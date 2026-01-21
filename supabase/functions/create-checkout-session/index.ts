/**
 * Create Checkout Session Edge Function
 * Creates a Stripe checkout session for Pro subscription purchases
 * 
 * Required Supabase secrets:
 * - STRIPE_SECRET_KEY: Your Stripe secret key
 * - STRIPE_PRICE_ID_PRO: The Stripe Price ID for the Pro subscription
 * 
 * Request body:
 * {
 *   user_id: string,
 *   tier: 'pro',
 *   success_url: string,
 *   cancel_url: string
 * }
 * 
 * Returns:
 * { url: string } - Stripe checkout URL
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const STRIPE_SECRET_KEY = Deno.env.get("STRIPE_SECRET_KEY");
const STRIPE_PRICE_ID_PRO = Deno.env.get("STRIPE_PRICE_ID_PRO");

// Stripe API base URL
const STRIPE_API_URL = "https://api.stripe.com/v1";

interface CheckoutRequest {
  user_id: string;
  tier: string;
  success_url: string;
  cancel_url: string;
}

interface StripeCheckoutSession {
  id: string;
  url: string;
}

async function createStripeCheckoutSession(
  customerId: string | null,
  email: string,
  priceId: string,
  successUrl: string,
  cancelUrl: string,
  userId: string
): Promise<StripeCheckoutSession> {
  const params = new URLSearchParams();
  
  params.append("mode", "subscription");
  params.append("success_url", successUrl);
  params.append("cancel_url", cancelUrl);
  params.append("line_items[0][price]", priceId);
  params.append("line_items[0][quantity]", "1");
  params.append("metadata[user_id]", userId);
  params.append("subscription_data[metadata][user_id]", userId);
  params.append("allow_promotion_codes", "true");
  
  if (customerId) {
    params.append("customer", customerId);
  } else {
    params.append("customer_email", email);
  }

  const response = await fetch(`${STRIPE_API_URL}/checkout/sessions`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${STRIPE_SECRET_KEY}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  if (!response.ok) {
    const error = await response.json();
    console.error("[create-checkout-session] Stripe API error:", error);
    throw new Error(error.error?.message || "Failed to create checkout session");
  }

  return await response.json();
}

Deno.serve(async (req: Request) => {
  // Only accept POST
  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "Method not allowed" }),
      { status: 405, headers: { "Content-Type": "application/json" } }
    );
  }

  // Check if Stripe is configured
  if (!STRIPE_SECRET_KEY) {
    console.error("[create-checkout-session] STRIPE_SECRET_KEY not configured");
    return new Response(
      JSON.stringify({ 
        error: "Payment system not configured",
        message: "Please contact support to complete your purchase"
      }),
      { status: 503, headers: { "Content-Type": "application/json" } }
    );
  }

  if (!STRIPE_PRICE_ID_PRO) {
    console.error("[create-checkout-session] STRIPE_PRICE_ID_PRO not configured");
    return new Response(
      JSON.stringify({ 
        error: "Subscription not configured",
        message: "Please contact support to complete your purchase"
      }),
      { status: 503, headers: { "Content-Type": "application/json" } }
    );
  }

  try {
    // Get auth header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    // Create Supabase client with user's JWT
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    
    // Parse request body
    const body: CheckoutRequest = await req.json();
    const { user_id, tier, success_url, cancel_url } = body;

    if (!user_id || !tier || !success_url || !cancel_url) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Get user email from Supabase
    const { data: user, error: userError } = await supabase
      .from("users")
      .select("id, username")
      .eq("id", user_id)
      .single();

    if (userError || !user) {
      console.error("[create-checkout-session] User not found:", userError);
      return new Response(
        JSON.stringify({ error: "User not found" }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );
    }

    // Get auth user for email
    const { data: authUser, error: authError } = await supabase.auth.admin.getUserById(user_id);
    
    if (authError || !authUser?.user?.email) {
      console.error("[create-checkout-session] Could not get user email:", authError);
      return new Response(
        JSON.stringify({ error: "Could not retrieve user email" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const email = authUser.user.email;

    // Check if user already has a Stripe customer ID
    const { data: entitlement } = await supabase
      .from("user_entitlements")
      .select("stripe_customer_id")
      .eq("user_id", user_id)
      .single();

    const stripeCustomerId = entitlement?.stripe_customer_id || null;

    // Get the price ID based on tier
    const priceId = tier === "pro" ? STRIPE_PRICE_ID_PRO : STRIPE_PRICE_ID_PRO;

    console.log("[create-checkout-session] Creating checkout session", {
      userId: user_id,
      tier,
      hasCustomerId: !!stripeCustomerId,
    });

    // Create Stripe checkout session
    const session = await createStripeCheckoutSession(
      stripeCustomerId,
      email,
      priceId,
      success_url,
      cancel_url,
      user_id
    );

    console.log("[create-checkout-session] Checkout session created:", session.id);

    return new Response(
      JSON.stringify({ url: session.url }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("[create-checkout-session] Error:", error);
    return new Response(
      JSON.stringify({ 
        error: "Failed to create checkout session",
        message: error.message 
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});

