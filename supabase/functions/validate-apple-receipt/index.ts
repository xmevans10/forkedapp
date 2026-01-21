import { createClient } from 'jsr:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

const APPLE_VERIFY_RECEIPT_URL_PRODUCTION = 'https://buy.itunes.apple.com/verifyReceipt';
const APPLE_VERIFY_RECEIPT_URL_SANDBOX = 'https://sandbox.itunes.apple.com/verifyReceipt';

interface AppleReceiptResponse {
  status: number;
  receipt?: {
    bundle_id: string;
    in_app?: Array<{
      product_id: string;
      transaction_id: string;
      original_transaction_id: string;
      purchase_date_ms: string;
      expires_date_ms?: string;
      is_trial_period?: string;
      is_in_intro_offer_period?: string;
    }>;
  };
  latest_receipt_info?: Array<{
    product_id: string;
    transaction_id: string;
    original_transaction_id: string;
    purchase_date_ms: string;
    expires_date_ms?: string;
    cancellation_date_ms?: string;
    is_trial_period?: string;
    is_in_intro_offer_period?: string;
  }>;
  pending_renewal_info?: Array<{
    auto_renew_status: string;
    expiration_intent?: string;
  }>;
}

const APPLE_STATUS_MESSAGES: Record<number, string> = {
  21000: 'Apple receipt server error',
  21002: 'Receipt data was malformed or missing',
  21003: 'Receipt could not be authenticated',
  21004: 'Shared secret mismatch',
  21005: 'Apple receipt server unavailable',
  21006: 'Subscription expired',
  21007: 'Sandbox receipt sent to production',
  21008: 'Production receipt sent to sandbox',
  21010: 'User account not found or has been deleted',
};

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Get auth token from header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Initialize Supabase client with service role for admin operations
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify JWT and get user ID
    const jwt = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(jwt);

    if (authError || !user) {
      console.error('[validate-apple-receipt] Auth error:', authError);
      return new Response(
        JSON.stringify({ error: 'Invalid authentication token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse request body
    const { receiptData } = await req.json();
    if (!receiptData) {
      return new Response(
        JSON.stringify({ error: 'Missing receipt data' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get Apple shared secret from environment
    const sharedSecret = Deno.env.get('APPLE_SHARED_SECRET');
    if (!sharedSecret) {
      console.error('[validate-apple-receipt] Missing APPLE_SHARED_SECRET environment variable');
      return new Response(
        JSON.stringify({ error: 'Server configuration error' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate receipt with Apple (try production first, then sandbox)
    let receiptResponse: AppleReceiptResponse;
    
    try {
      // Try production endpoint first
      const productionResponse = await fetch(APPLE_VERIFY_RECEIPT_URL_PRODUCTION, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          'receipt-data': receiptData,
          'password': sharedSecret,
          'exclude-old-transactions': true,
        }),
      });

      receiptResponse = await productionResponse.json() as AppleReceiptResponse;

      // Status 21007 means this is a sandbox receipt, retry with sandbox endpoint
      if (receiptResponse.status === 21007) {
        console.log('[validate-apple-receipt] Sandbox receipt detected, retrying with sandbox endpoint');
        const sandboxResponse = await fetch(APPLE_VERIFY_RECEIPT_URL_SANDBOX, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            'receipt-data': receiptData,
            'password': sharedSecret,
            'exclude-old-transactions': true,
          }),
        });

        receiptResponse = await sandboxResponse.json() as AppleReceiptResponse;
      }
    } catch (error) {
      console.error('[validate-apple-receipt] Error calling Apple API:', error);
      return new Response(
        JSON.stringify({ error: 'Failed to validate receipt with Apple' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check receipt validation status
    if (receiptResponse.status !== 0 && receiptResponse.status !== 21006) {
      const errorMessage = APPLE_STATUS_MESSAGES[receiptResponse.status] || 'Receipt validation failed';
      console.error('[validate-apple-receipt] Apple receipt validation failed:', receiptResponse.status, errorMessage);
      return new Response(
        JSON.stringify({ 
          error: errorMessage, 
          status: receiptResponse.status 
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Extract latest subscription info
    const latestReceiptInfo = receiptResponse.latest_receipt_info;
    if (!latestReceiptInfo || latestReceiptInfo.length === 0) {
      console.log('[validate-apple-receipt] No subscription found in receipt');
      return new Response(
        JSON.stringify({ 
          success: true,
          isPro: false,
          message: 'No active subscription found'
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get most recent transaction (prefer latest expiry when available)
    const sortedTransactions = latestReceiptInfo.sort((a, b) => {
      const aExpiry = a.expires_date_ms ? parseInt(a.expires_date_ms) : 0;
      const bExpiry = b.expires_date_ms ? parseInt(b.expires_date_ms) : 0;
      if (aExpiry !== bExpiry) {
        return bExpiry - aExpiry;
      }

      return parseInt(b.purchase_date_ms) - parseInt(a.purchase_date_ms);
    });
    const latestTransaction = sortedTransactions[0];
    const pendingRenewal = receiptResponse.pending_renewal_info?.[0];

    // Check if subscription is active
    const expiresAt = latestTransaction.expires_date_ms 
      ? new Date(parseInt(latestTransaction.expires_date_ms))
      : null;
    const isCancelled = !!latestTransaction.cancellation_date_ms;
    const isTrial = latestTransaction.is_trial_period === 'true';
    const isActive = expiresAt && expiresAt > new Date() && !isCancelled && receiptResponse.status !== 21006;
    const cancelAtPeriodEnd = pendingRenewal?.auto_renew_status === '0';
    const currentPeriodStart = latestTransaction.purchase_date_ms
      ? new Date(parseInt(latestTransaction.purchase_date_ms))
      : null;

    // Update subscriptions table
    const subscriptionStatus = isActive ? 'active' : 'expired';
    const { error: subError } = await supabase
      .from('subscriptions')
      .upsert({
        user_id: user.id,
        platform: 'ios',
        product_id: latestTransaction.product_id,
        status: subscriptionStatus,
        expires_at: expiresAt?.toISOString(),
        renewed_at: new Date(parseInt(latestTransaction.purchase_date_ms)).toISOString(),
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'user_id,platform,status',
      });

    if (subError) {
      console.error('[validate-apple-receipt] Error updating subscriptions table:', subError);
      return new Response(
        JSON.stringify({
          error: 'Failed to update subscription status',
          details: subError.message,
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Update user_entitlements table
    const entitlementTier = isActive || isTrial ? 'pro' : 'free';
    const billingStatus = isActive || isTrial ? 'active' : isCancelled ? 'canceled' : 'expired';
    const subscriptionStatusValue = isTrial ? 'trialing' : isActive ? 'active' : 'expired';
    const { error: entitlementError } = await supabase
      .from('user_entitlements')
      .upsert({
        user_id: user.id,
        tier: entitlementTier,
        recipes_quota: entitlementTier === 'pro' ? 999999 : 10,
        images_quota: entitlementTier === 'pro' ? 999999 : 3,
        unlimited_images: entitlementTier === 'pro',
        billing_status: billingStatus,
        subscription_status: subscriptionStatusValue,
        current_period_start: currentPeriodStart?.toISOString(),
        current_period_end: expiresAt?.toISOString(),
        cancel_at_period_end: cancelAtPeriodEnd,
        subscription_id: latestTransaction.original_transaction_id,
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'user_id',
      });

    if (entitlementError) {
      console.error('[validate-apple-receipt] Error updating user_entitlements:', entitlementError);
      return new Response(
        JSON.stringify({
          error: 'Failed to update entitlements',
          details: entitlementError.message,
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('[validate-apple-receipt] Receipt validated successfully', {
      user_id: user.id,
      product_id: latestTransaction.product_id,
      is_active: isActive,
      expires_at: expiresAt?.toISOString(),
    });

    return new Response(
      JSON.stringify({
        success: true,
        isPro: isActive,
        expiresAt: expiresAt?.toISOString(),
        productId: latestTransaction.product_id,
        isTrial,
        cancelAtPeriodEnd,
        billingStatus,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('[validate-apple-receipt] Unexpected error:', error);
    return new Response(
      JSON.stringify({ 
        error: 'Internal server error',
        message: error instanceof Error ? error.message : String(error)
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
