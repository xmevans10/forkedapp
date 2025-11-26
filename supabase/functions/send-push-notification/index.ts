import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Restrict CORS to trusted origins only - prevents unauthorized cross-origin calls
const corsHeaders = {
  'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') || 'https://app.forked.io',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

interface PushNotificationPayload {
  to: string // Device token
  title: string
  body: string
  data?: {
    type?: string
    recipeId?: string
    userId?: string
    notificationId?: string
  }
  categoryId?: string
  sound?: string
  priority?: 'default' | 'normal' | 'high'
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  // SECURITY: This function requires authenticated users and enforces that
  // callers can only send notifications to themselves (user.id === userId).
  // This prevents spam attacks where authenticated users target other users.

  try {
    // Create Supabase client
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    )

    // Get the current user
    const {
      data: { user },
    } = await supabaseClient.auth.getUser()

    if (!user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    const { userId, title, body, data, categoryId, channelId } = await req.json()

    // Validate required fields
    if (!userId || !title || !body) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: userId, title, body' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Ensure the caller can only send notifications to themselves
    // This prevents spam attacks where authenticated users target other users
    if (user.id !== userId) {
      return new Response(
        JSON.stringify({ error: 'Forbidden - cannot send notifications to other users' }),
        {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Get user's device tokens
    const { data: tokens, error: tokensError } = await supabaseClient
      .from('device_tokens')
      .select('token')
      .eq('user_id', userId)

    if (tokensError) {
      console.error('Error fetching device tokens:', tokensError)
      return new Response(
        JSON.stringify({ error: 'Failed to fetch device tokens' }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    if (!tokens || tokens.length === 0) {
      return new Response(
        JSON.stringify({ message: 'No device tokens found for user', sent: 0 }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Check if user should receive notifications (using the database function)
    const { data: shouldSend, error: checkError } = await supabaseClient
      .rpc('should_send_notification', {
        p_user_id: userId,
        p_notification_type: data?.type || 'general'
      })

    if (checkError) {
      console.error('Error checking notification preferences:', checkError)
      // Continue anyway - better to send than not send
    }

    if (shouldSend === false) {
      return new Response(
        JSON.stringify({ message: 'User has disabled this notification type', sent: 0 }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Prepare notification payloads
    const expoAccessToken = Deno.env.get('EXPO_ACCESS_TOKEN')
    if (!expoAccessToken) {
      console.error('EXPO_ACCESS_TOKEN not configured')
      return new Response(
        JSON.stringify({ error: 'Push notification service not configured' }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    const notificationPayloads = tokens.map(token => ({
      to: token.token,
      title,
      body,
      data: data || {},
      ...(categoryId && { categoryId }),
      ...(channelId && { channelId }),
      sound: 'default',
      priority: 'default' as const,
    }))

    // Send notifications via Expo's push service
    const results = await Promise.allSettled(
      notificationPayloads.map(async (payload) => {
        const response = await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${expoAccessToken}`,
          },
          body: JSON.stringify(payload),
        })

        if (!response.ok) {
          const errorText = await response.text()
          console.error(`Push notification failed for token ${payload.to}:`, errorText)
          throw new Error(`Expo API error: ${response.status} ${errorText}`)
        }

        return await response.json()
      })
    )

    // Count successful sends
    const successful = results.filter(result =>
      result.status === 'fulfilled'
    ).length

    const failed = results.filter(result =>
      result.status === 'rejected'
    ).length

    console.log(`Push notifications sent: ${successful} successful, ${failed} failed`)

    // Log analytics to telemetry
    try {
      // Log delivery metrics
      console.log(`[Telemetry:${new Date().toISOString()}] push_notification_sent`, {
        userId,
        notificationType: data?.type || 'general',
        successfulCount: successful,
        failedCount: failed,
        tokenCount: tokens.length,
        title,
      });

      if (failed > 0) {
        console.log(`[Telemetry:${new Date().toISOString()}] push_notification_failed`, {
          userId,
          notificationType: data?.type || 'general',
          failedCount: failed,
          tokenCount: tokens.length,
          title,
        });
      }

      // Optional: Store in database for detailed analytics
      await supabaseClient.from('analytics_events').insert({
        user_id: userId,
        event_type: 'push_notification_sent',
        event_data: {
          title,
          type: data?.type,
          successful,
          failed,
          total_tokens: tokens.length
        }
      })
    } catch (analyticsError) {
      console.error('Error logging analytics:', analyticsError)
      // Don't fail the request for analytics errors
    }

    return new Response(
      JSON.stringify({
        message: 'Push notifications processed',
        sent: successful,
        failed,
        total_tokens: tokens.length
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )

  } catch (error) {
    console.error('Error in send-push-notification function:', error)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  }
})
