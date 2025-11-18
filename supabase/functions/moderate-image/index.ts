import { serve } from 'https://deno.land/std@0.200.0/http/server.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface ModerationResponse {
  safe: boolean;
  reason?: string;
}

/**
 * Moderate image using Google Cloud Vision SafeSearch API
 * Returns { safe: boolean, reason?: string }
 */
async function moderateImage(imageBase64: string): Promise<ModerationResponse> {
  const apiKey = Deno.env.get('GOOGLE_CLOUD_VISION_API_KEY');
  
  if (!apiKey) {
    console.error('[Moderation] GOOGLE_CLOUD_VISION_API_KEY not set');
    // If API key is not set, allow image through (fail open for development)
    return { safe: true };
  }

  try {
    const response = await fetch(
      `https://vision.googleapis.com/v1/images:annotate?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: [
            {
              image: {
                content: imageBase64,
              },
              features: [
                {
                  type: 'SAFE_SEARCH_DETECTION',
                  maxResults: 1,
                },
              ],
            },
          ],
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[Moderation] Vision API error:', response.status, errorText);
      // Fail open on API errors
      return { safe: true };
    }

    const data = await response.json();
    
    if (data.responses && data.responses[0] && data.responses[0].safeSearchAnnotation) {
      const safeSearch = data.responses[0].safeSearchAnnotation;
      
      // Block if adult or racy is LIKELY or VERY_LIKELY
      // Likelihood values: UNKNOWN, VERY_UNLIKELY, UNLIKELY, POSSIBLE, LIKELY, VERY_LIKELY
      const adultLevel = safeSearch.adult || 'UNKNOWN';
      const racyLevel = safeSearch.racy || 'UNKNOWN';
      
      const blockedLevels = ['LIKELY', 'VERY_LIKELY'];
      
      if (blockedLevels.includes(adultLevel)) {
        return { safe: false, reason: 'Image contains adult content' };
      }
      
      if (blockedLevels.includes(racyLevel)) {
        return { safe: false, reason: 'Image contains inappropriate content' };
      }
      
      return { safe: true };
    }
    
    // If no safe search annotation, allow through
    return { safe: true };
  } catch (error) {
    console.error('[Moderation] Error moderating image:', error);
    // Fail open on errors
    return { safe: true };
  }
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { imageBase64 } = await req.json();

    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return new Response(
        JSON.stringify({ error: 'imageBase64 is required' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const result = await moderateImage(imageBase64);

    return new Response(
      JSON.stringify(result),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('[Moderation] Error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});










