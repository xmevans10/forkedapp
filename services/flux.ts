/**
 * Black Forest Labs Flux API Integration
 * Used for high-quality food photography image generation
 * 
 * 🚨 SECURITY: Never log bflApiKey or include it in telemetry
 */

import Constants from 'expo-constants';
import axios from 'axios';
import { supabase } from './supabase';

// Get API key from Expo constants
const bflApiKey = Constants.expoConfig?.extra?.BFL_API_KEY;

if (!bflApiKey) {
  throw new Error(
    'BFL_API_KEY is not configured. Provide it via environment variable before starting the app.'
  );
}

const BFL_API_BASE_URL = 'https://api.bfl.ai/v1';

interface FluxRequest {
  prompt: string;
  width?: number;
  height?: number;
  prompt_upsampling?: boolean;
  seed?: number;
  safety_tolerance?: number;
  output_format?: 'jpeg' | 'png';
  webhook_url?: string;
  webhook_secret?: string;
}

interface FluxResponse {
  id: string;
  polling_url: string;
  status: string;
}

interface FluxResult {
  status: 'Ready' | 'Error' | 'Failed' | 'Processing';
  result?: {
    sample: string; // Signed URL
  };
  error?: string;
}

/**
 * Download and store image from temporary BFL URL to Supabase Storage
 * @param signedUrl Temporary signed URL from BFL
 * @param userId User ID for storage path
 * @param recipeId Recipe ID for filename
 * @returns Promise with permanent public URL or null if failed
 */
export async function downloadAndStoreImage(
  signedUrl: string, 
  userId: string, 
  recipeId: string
): Promise<string | null> {
  try {
    // Download the image from the signed URL
    const imageResponse = await fetch(signedUrl);
    if (!imageResponse.ok) {
      console.error('[Storage] Failed to download image:', imageResponse.status);
      return null;
    }

    const imageBuffer = await imageResponse.arrayBuffer();
    const imageBytes = new Uint8Array(imageBuffer);
    
    // Generate filename with user prefix for storage policy compliance
    const filename = `${userId}/${recipeId}.jpg`;
    
    // Upload to Supabase Storage
    const { error } = await supabase.storage
      .from('recipe-images')
      .upload(filename, imageBytes, {
        contentType: 'image/jpeg',
        upsert: true
      });
    
    if (error) {
      console.error('[Storage] Failed to upload image:', error);
      return null;
    }
    
    // Get the public URL
    const { data: urlData } = supabase.storage
      .from('recipe-images')
      .getPublicUrl(filename);

    return urlData.publicUrl;
    
  } catch (error) {
    console.error('[Storage] Error downloading and storing image:', error);
    return null;
  }
}

/**
 * Generate an image using Black Forest Labs Flux1.1 Pro
 * @param prompt Text description of the desired image
 * @param options Additional generation options
 * @param userId User ID for storage (optional, for persistence)
 * @param recipeId Recipe ID for storage (optional, for persistence)
 * @returns Promise with the image URL or error
 */
export async function generateFluxImage(
  prompt: string,
  options: Partial<FluxRequest> = {},
  userId?: string,
  recipeId?: string
): Promise<{ success: boolean; imageUrl?: string; error?: string }> {
  try {
    // Create the request
    const requestData: FluxRequest = {
      prompt,
      width: 1024,
      height: 1024,
      output_format: 'jpeg',
      prompt_upsampling: false,
      safety_tolerance: 2,
      ...options,
    };

    const response = await axios.post<FluxResponse>(
      `${BFL_API_BASE_URL}/flux-pro-1.1`,
      requestData,
      {
        headers: {
          'accept': 'application/json',
          'x-key': bflApiKey,
          'Content-Type': 'application/json',
        },
      }
    );

    const { id, polling_url } = response.data;

    // Poll for the result
    return await pollForFluxResult(polling_url, id, userId, recipeId);

  } catch (error) {
    console.error('[Flux] Error creating request:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
  }
}

/**
 * Poll for the Flux image generation result
 * @param pollingUrl URL to poll for results
 * @param requestId Request ID for logging
 * @param userId User ID for storage (optional)
 * @param recipeId Recipe ID for storage (optional)
 * @returns Promise with the final result
 */
async function pollForFluxResult(
  pollingUrl: string,
  requestId: string,
  userId?: string,
  recipeId?: string
): Promise<{ success: boolean; imageUrl?: string; error?: string }> {
  const maxAttempts = 60; // 30 seconds max (0.5s intervals)
  let attempts = 0;

  while (attempts < maxAttempts) {
    try {
      await new Promise(resolve => setTimeout(resolve, 500)); // Wait 0.5 seconds
      attempts++;

      const response = await axios.get<FluxResult>(pollingUrl, {
        headers: {
          'accept': 'application/json',
          'x-key': bflApiKey,
        },
      });

      const { status, result, error } = response.data;

      if (status === 'Ready' && result?.sample) {
        
        // If we have userId and recipeId, download and store the image permanently
        if (userId && recipeId) {
          const permanentUrl = await downloadAndStoreImage(result.sample, userId, recipeId);
          
          if (permanentUrl) {
            return {
              success: true,
              imageUrl: permanentUrl, // Permanent Supabase URL
            };
          } else {
            // Fallback to temporary URL if storage fails
            return {
              success: true,
              imageUrl: result.sample, // Temporary BFL URL as fallback
            };
          }
        } else {
          // No storage parameters provided, return temporary URL
          return {
            success: true,
            imageUrl: result.sample, // This is a signed URL valid for 10 minutes
          };
        }
      } else if (status === 'Error' || status === 'Failed') {
        console.error(`[Flux] Generation failed: ${error || 'Unknown error'}`);
        return {
          success: false,
          error: error || 'Image generation failed',
        };
      } else if (status === 'Processing') {
        // Continue polling
        continue;
      }

    } catch (error) {
      console.error(`[Flux] Error polling for result (attempt ${attempts}):`, error);
      // Continue polling unless it's a critical error
    }
  }

  // Timeout
  console.error(`[Flux] Timeout waiting for image generation (${maxAttempts} attempts)`);
  return {
    success: false,
    error: 'Image generation timed out',
  };
}

/**
 * Generate a detailed Art Director-style prompt for food photography
 * Returns structured prompt with LAYOUT, DISH, ENVIRONMENT, and CAMERA sections
 */
function generateArtDirectorPrompt(recipeTitle: string, style: string): string {
  // Map styles to aesthetic choices with composition rules
  const styleMap: Record<string, { view: string; background: string; aesthetic: string; composition: string }> = {
    comfort: {
      view: '45-degree',
      background: 'Rustic wooden table with warm tones and natural grain',
      aesthetic: 'Cozy, inviting, and homestyle. Evokes warmth and nostalgia.',
      composition: 'Centered, warm, inviting composition with rustic charm',
    },
    fine: {
      view: '45-degree',
      background: 'Elegant marble surface with subtle veining',
      aesthetic: 'Refined, sophisticated, and upscale. Restaurant-quality presentation.',
      composition: 'Perfectly centered, elegant, sophisticated composition',
    },
    street: {
      view: 'top-down',
      background: 'Weathered street vendor cart or newspaper',
      aesthetic: 'Casual, authentic, and vibrant. Street food energy.',
      composition: 'Centered top-down view, casual but balanced composition',
    },
    fusion: {
      view: '45-degree',
      background: 'Modern slate or concrete surface',
      aesthetic: 'Contemporary, artistic, and innovative. Bold flavor combinations.',
      composition: 'Centered, modern, artistic composition with bold visual impact',
    },
    traditional: {
      view: '45-degree',
      background: 'Traditional serving surface appropriate to cuisine',
      aesthetic: 'Authentic, classic, and culturally respectful presentation.',
      composition: 'Centered, traditional, culturally appropriate composition',
    },
    mediterranean: {
      view: '45-degree',
      background: 'Natural stone or terracotta surface with Mediterranean colors',
      aesthetic: 'Fresh, healthy, and sun-kissed. Mediterranean lifestyle.',
      composition: 'Centered, fresh, sun-kissed composition with natural balance',
    },
    asian: {
      view: '45-degree',
      background: 'Bamboo or dark wood surface with Asian aesthetic',
      aesthetic: 'Harmonious, balanced, and umami-rich. Asian culinary tradition.',
      composition: 'Centered, harmonious, balanced composition with Asian aesthetic',
    },
    latin: {
      view: '45-degree',
      background: 'Colorful ceramic or vibrant surface with Latin flair',
      aesthetic: 'Vibrant, colorful, and spicy. Latin American energy.',
      composition: 'Centered, vibrant, colorful composition with Latin energy',
    },
    italian: {
      view: '45-degree',
      background: 'Italian marble or rustic wood with Italian colors',
      aesthetic: 'Rustic, authentic, and herbaceous. Italian culinary tradition.',
      composition: 'Centered, rustic, authentic Italian composition',
    },
    french: {
      view: '45-degree',
      background: 'Elegant French surface with sophisticated tones',
      aesthetic: 'Elegant, refined, and sophisticated. French culinary artistry.',
      composition: 'Centered, elegant, refined French composition',
    },
    bbq: {
      view: '45-degree',
      background: 'Weathered wood or metal surface with BBQ aesthetic',
      aesthetic: 'Smoky, charred, and outdoor cooking energy.',
      composition: 'Centered, smoky, outdoor cooking composition',
    },
    baked: {
      view: '45-degree',
      background: 'Warm kitchen surface with baking aesthetic',
      aesthetic: 'Warm, comforting, and home-baked goodness.',
      composition: 'Centered, warm, home-baked composition',
    },
    raw: {
      view: '45-degree',
      background: 'Natural, organic surface with fresh aesthetic',
      aesthetic: 'Fresh, natural, and uncooked vitality.',
      composition: 'Centered, fresh, natural raw food composition',
    },
    soup: {
      view: '45-degree',
      background: 'Warm, comforting surface with soup aesthetic',
      aesthetic: 'Warm, comforting, and nourishing.',
      composition: 'Centered, warm, comforting soup composition',
    },
    pasta: {
      view: '45-degree',
      background: 'Italian-inspired surface with pasta aesthetic',
      aesthetic: 'Creamy, satisfying, and Italian comfort.',
      composition: 'Centered, creamy, Italian pasta composition',
    },
    'one-pot': {
      view: '45-degree',
      background: 'Simple, practical surface with one-pot aesthetic',
      aesthetic: 'Simple, practical, and convenient cooking.',
      composition: 'Centered, simple, practical one-pot composition',
    },
    professional: {
      view: '45-degree',
      background: 'Professional studio setting with clean white or neutral surface',
      aesthetic: 'Professional food photography with perfect lighting and composition.',
      composition: 'Perfectly centered, professional, appetizing composition',
    },
    cartoon: {
      view: '45-degree',
      background: 'Bright, colorful illustrated background with cartoon elements',
      aesthetic: 'Vibrant illustrated food art with bold outlines and saturated colors. Fun, playful, and whimsical cartoon style.',
      composition: 'Centered, bold, illustrated composition with exaggerated proportions',
    },
    'disposable-camera': {
      view: '45-degree',
      background: 'Vintage 1990s setting with worn surface and date stamp visible',
      aesthetic: 'Grainy, nostalgic 35mm disposable camera aesthetic with light leaks. Washed-out colors and timestamp in corner.',
      composition: 'Casual off-center composition with vintage date stamp visible',
    },
    sketchbook: {
      view: '45-degree',
      background: 'Textured paper or sketchbook page with pencil marks',
      aesthetic: 'Hand-drawn pencil sketch with detailed shading and crosshatching. Artistic, detailed line work on paper.',
      composition: 'Detailed sketch composition with visible pencil strokes and shading',
    },
    polaroid: {
      view: '45-degree',
      background: 'Instant film photography with white Polaroid border',
      aesthetic: 'Instant camera aesthetic with characteristic white borders and slightly faded colors. Nostalgic 1980s feel.',
      composition: 'Casual centered composition with thick white Polaroid borders',
    },
    watercolor: {
      view: '45-degree',
      background: 'Soft watercolor painted surface with blended colors',
      aesthetic: 'Soft painted food illustration with watercolor technique. Dreamy, artistic, with flowing color gradients.',
      composition: 'Painterly watercolor composition with soft color transitions',
    },
    vintage: {
      view: '45-degree',
      background: 'Retro 1970s kitchen setting with warm muted tones',
      aesthetic: 'Retro 1970s food magazine photography with warm color palette. Nostalgic, earthy, and sophisticated styling.',
      composition: 'Centered 1970s-style composition with warm, muted color grading',
    },
    minimalist: {
      view: '45-degree',
      background: 'Pure white or very light neutral surface with minimal styling',
      aesthetic: 'Clean, simple, minimalist aesthetic with high-key lighting. Focuses entirely on the dish with no distractions.',
      composition: 'Clean, centered, minimalist composition with maximum whitespace',
    },
  };

  const styleConfig = styleMap[style] || styleMap.comfort;
  
  // Generate style-specific prompts with unique structures for each artistic approach
  if (style === 'cartoon') {
    return `Illustrated food art cartoon: ${recipeTitle}

STYLE: Digital illustration, bold outlines, vibrant colors, animated food aesthetic
TECHNIQUE: Vector art style with hand-drawn appeal, exaggerated proportions, whimsical charm

COMPOSITION:
- Bold, colorful background with cartoon landscape elements
- Dish depicted with playful exaggeration and personality
- Vibrant color palette with saturated, eye-catching hues
- Comic-style elements (shine effects, pop expressions)
- Expressive food characters and elements
- Fun, lighthearted energy throughout

LIGHTING:
- Bright, even cartoon lighting without realistic shadows
- Solid colors and clean fills instead of gradients
- Bold outlines separating all elements
- High contrast, vibrant color choices

VISUAL ELEMENTS:
- The dish as the cheerful main character
- Supporting food elements as playful companions
- Speech bubbles or decorative text elements optional
- Whimsical props and background scenery
- Rainbow or colorful patterns in background
- Starburst effects and motion lines

OUTPUT: High-energy, joyful illustrated food cartoon, perfect for children's books or fun social media`;
  }
  
  if (style === 'disposable-camera') {
    return `Disposable camera snapshot: ${recipeTitle}

MEDIUM: Vintage 1990s point-and-shoot film photography, 35mm disposable camera
AESTHETIC: Nostalgic, grainy, imperfect, authentic disposable camera quality

FILM CHARACTERISTICS:
- Heavy grain and noise throughout image
- Washed out, faded color palette with color shifts
- Light leaks in corners (yellow, green, or pink tints)
- Vignetting around edges with darkened corners
- Soft focus and slightly blurry areas
- Uneven exposure and color casting
- Visible date stamp in corner (format: MM/DD/YY)

COMPOSITION:
- Off-center, casual snapshot framing (not perfectly composed)
- Imperfect white balance (warm or cool color cast)
- Slightly crooked or tilted horizon
- Random subject placement, not centered
- Accidental reflection or finger near edge possible

LIGHTING:
- Inconsistent, natural indoor or outdoor lighting
- Flat, unflattering light quality
- No professional fill lighting or softboxes
- Shadow and highlight clipping
- Color temperature shifts

PROPS & SETTING:
- Casual home kitchen or outdoor picnic setting
- Authentic vintage 1990s background elements
- Worn, lived-in surface textures
- Real household items scattered around
- No styled or artificial elements

OUTPUT: Authentic 1990s disposable camera photo, imperfect and wonderfully nostalgic`;
  }
  
  if (style === 'sketchbook') {
    return `Detailed pencil sketch: ${recipeTitle}

MEDIUM: Graphite pencil drawing on textured paper, sketchbook page
TECHNIQUE: Hand-drawn, detailed line work with careful shading and crosshatching

DRAWING STYLE:
- Realistic detailed pencil rendering of the dish
- Visible pencil strokes and hatching lines
- Detailed crosshatching for shadows and depth
- Varied line weights (thicker outlines, lighter detail lines)
- Careful attention to texture (fabric weave, surface texture, ingredient detail)

COMPOSITION:
- Centered dish occupying 60-70% of the page
- Sketched background with light detail work
- Annotations or recipe notes visible around edges
- Page edges and paper texture visible
- Slight wear marks, smudges, or eraser marks authentic to sketchbook

SHADING:
- Gradual tonal transitions using pencil shading
- Significant shadow areas rendered with crosshatching
- Careful highlight preservation (white paper showing through)
- Dimensional, sculptural quality to the rendering
- Deep shadow areas with layered hatching

DETAILS:
- Individual ingredients visible with careful detail
- Realistic food texture rendering (crust, moisture, texture)
- Sketched utensils and props around the dish
- Light background elements sketched lightly
- Authentic sketchbook page with visible spiral binding or edge wear

OUTPUT: Beautiful detailed pencil sketch as if from a chef's sketchbook, artistic and technically proficient`;
  }
  
  if (style === 'polaroid') {
    return `Instant film Polaroid: ${recipeTitle}

MEDIUM: Instant Polaroid film photograph, SX-70 or 600 film stock
AESTHETIC: Nostalgic 1980s instant photography, authentic Polaroid characteristics

POLAROID FEATURES:
- Thick white border frame (typical Polaroid white frame 3-4mm)
- Slightly faded, vintage color palette
- Warm color cast with red/orange color shift
- Soft, dreamlike focus with slight blur
- Vignetting with darker edges
- Visible film grain and texture
- Color separation/shifting at edges (cyan/magenta fringing possible)
- Handwritten caption in white margin (date, location, or note)

COMPOSITION:
- Centered subject on the film area
- Casual snapshot quality
- White border dominates lower portion of image
- Imperfect framing, slightly tilted
- Authentic snapshot feel, not overly composed

LIGHTING:
- Warm, diffused indoor lighting (flash-lit look)
- Soft transitions without harsh shadows
- Slight overexposure giving dreamy quality
- Color cast toward warm yellows/oranges
- No professional lighting

SETTING:
- Casual home kitchen or diner setting
- Vintage 1980s props and decor visible
- Nostalgic background elements
- Real, lived-in environment
- Polaroid-era aesthetic throughout

OUTPUT: Authentic vintage Polaroid instant film photo from the 1980s, warm nostalgic feeling`;
  }
  
  if (style === 'watercolor') {
    return `Watercolor food painting: ${recipeTitle}

MEDIUM: Watercolor paint on paper, loose artistic technique
TECHNIQUE: Transparent washes, wet-on-wet blending, flowing color transitions

PAINTING STYLE:
- Loose, expressive brushwork (not overly detailed)
- Transparent watercolor washes and layers
- Soft color bleeding and gradual transitions between hues
- Visible brushstrokes with organic, flowing quality
- Strategic use of white paper showing through translucent color

COLOR APPROACH:
- Harmonious, soft color palette
- Color washes blending into one another
- Subtle color transitions and gradations
- Watercolor sparkle and luminosity
- Some areas left minimal or sketchy for artistic effect

COMPOSITION:
- Organic, natural composition (not strictly centered)
- Flowing arrangement of food elements
- Background suggests environment rather than defining it
- Artistic negative space with visible paper
- Balanced but painterly arrangement

DETAILS:
- Dish rendered with gestural brushwork
- Ingredients suggested rather than photorealistic
- Delicate food texture suggested with light washes
- Minimal but effective line work for definition
- Atmospheric, dreamy quality overall

LIGHTING:
- Soft, diffused watercolor lighting
- Luminous quality with color translucency
- Shadows rendered as color rather than dark tones
- Atmospheric perspective with color temperature shifts
- Gentle, painterly light

OUTPUT: Beautiful loose watercolor painting of the dish, artistic and fluid with soft color transitions`;
  }
  
  if (style === 'vintage') {
    return `1970s retro food magazine photography: ${recipeTitle}

ERA: 1970s food photography, magazine editorial style
AESTHETIC: Warm, earthy, nostalgic 70s color palette and styling

COLOR PALETTE:
- Warm muted tones: burnt orange, olive green, mustard yellow, rust
- Faded, slightly desaturated colors (not bright or punchy)
- Warm color temperature throughout
- Earth tones and natural hues
- Avocado, harvest gold, brown tones prominent
- Film stock warmth and slight color shift

STYLING:
- 1970s props and dishware (pottery, wooden items, macrame)
- Wood grain surfaces and natural materials
- Retro kitchen linens and textured fabrics
- Vintage plant or flower arrangements
- Period-appropriate cooking equipment visible
- Warm wooden furniture and surfaces

COMPOSITION:
- Styled arrangement with intentional placement
- Slightly overhead or 45-degree angle
- Generous props and surrounding elements
- Warm, inviting, homey arrangement
- Magazine-quality but with 70s aesthetic
- Food presented in appetizing 1970s style

LIGHTING:
- Warm, diffused studio lighting (classic 70s style)
- Soft fill light creating gentle shadows
- Warm color temperature throughout
- Natural window light filtered through fabrics
- No harsh shadows, warm overall tone
- Vintage color grading with warm cast

PHOTOGRAPHY STYLE:
- Professional magazine photography quality
- Slightly soft focus for dreamy 70s feel
- Warm film stock simulation
- Depth of field with selective focus
- Vintage photography grain and texture

OUTPUT: Gorgeous 1970s-style food magazine photography with warm, nostalgic, earthy aesthetic`;
  }
  
  if (style === 'minimalist') {
    return `Minimalist food photography: ${recipeTitle}

STYLE: Extreme minimalism, maximum whitespace, zen aesthetic
PHILOSOPHY: Less is more, focus entirely on the subject, clean and stark

COMPOSITION:
- Dish placed in expansive negative white space
- Massive empty areas around the food (70%+ of frame)
- Off-center placement (rule of thirds) in minimal space
- Simple, uncluttered arrangement
- Every element serves a purpose, nothing extra
- Generous breathing room around subject

BACKGROUND:
- Pure white or light neutral (off-white, pale gray)
- Completely featureless, smooth background
- No props, decorations, or surrounding elements
- Stark, clean, infinite white void
- No distracting elements whatsoever

LIGHTING:
- High-key lighting, very bright overall
- Minimal shadows or completely shadowless
- Soft, even, diffused studio light
- Clean, clinical illumination
- No dramatic shadows or depth shadows
- Bright enough to nearly wash out detail

FOCUS:
- Razor sharp focus on the dish only
- Minimal depth of field (nearly everything in focus)
- Clean, crisp details on the food
- No blur or atmospheric effects
- Technical perfection and clarity
- Every ingredient detail visible

THE DISH:
- Perfectly presented, elegant arrangement
- Clean presentation with minimal styling
- Realistic food render, but isolated
- Simple, beautiful plating
- Architectural quality to presentation
- Refined, sophisticated simplicity

OUTPUT: Stark, beautiful minimalist food photography with maximum whitespace and pure white void, zen-like and meditative`;
  }

  // Default prompt for other styles
  const prompt = `Professional food photography: ${recipeTitle}

LAYOUT:
- View: ${styleConfig.view}
- Background: ${styleConfig.background}
- Lighting: Natural window lighting with soft diffusion, creating gentle highlights and shadows
- Style: Photorealistic, appetizing, professional food photography aesthetic
- Shadows: Soft and dimensional, enhancing depth and texture
- Focus: Sharp focus on the dish with slight background blur
- Depth: Shallow depth of field emphasizing the main dish
- Balance: Equal negative space on all sides of the dish for perfect composition

COMPOSITION:
- Primary Subject: Dish centered in frame, occupying 60-70% of image area
- Balance: Equal negative space on all sides of the dish
- Rule of Thirds: Main focal point at center intersection
- Symmetry: Balanced composition with dish as clear focal point
- Orientation: Dish positioned at center of frame, not off to sides
- Centering: Subject perfectly centered both horizontally and vertically

DISH:
- Presentation: Artfully plated with attention to color, texture, and composition
- Plate: Appropriate dishware for the style (rustic, elegant, casual, or modern)
- Contents: ${recipeTitle} with visible key ingredients
- Arrangement: Thoughtfully composed to showcase the dish's best qualities
- Garnish: Fresh herbs or complementary garnish that enhances visual appeal
- Temperature: Steam or freshness indicators if appropriate

ENVIRONMENT:
- Surface: ${styleConfig.background}
- Props: Complementary ingredients, utensils, or serving pieces that tell the dish's story
- Aesthetic: ${styleConfig.aesthetic}
- Action: Natural styling that suggests the dish is ready to be enjoyed

CAMERA:
- Framing: Medium shot with dish centered and occupying 60-70% of frame
- Positioning: Subject centered both horizontally and vertically
- Focus: Main dish in sharp focus with artistic bokeh in background
- Angle: 45-degree angle from directly above, maintaining centered composition
- Centering: Perfectly centered composition with equal space on all sides

High-resolution, photorealistic, professional food photography quality, appetizing presentation, Instagram-worthy aesthetic.`;

  return prompt;
}

/**
 * Generate a recipe image using Flux with Art Director-style prompts
 * @param recipeTitle Title of the recipe
 * @param style Cuisine style
 * @param userId User ID for storage (optional, for persistence)
 * @param recipeId Recipe ID for storage (optional, for persistence)
 * @returns Promise with the image URL or error
 */
export async function generateRecipeImage(
  recipeTitle: string,
  style: string = 'comfort',
  userId?: string,
  recipeId?: string,
  imageStyle: string = 'professional'
): Promise<{ success: boolean; imageUrl?: string; error?: string }> {
  
  // Generate detailed Art Director prompt using the imageStyle parameter
  const enhancedPrompt = generateArtDirectorPrompt(recipeTitle, imageStyle);
  
  // Log prompt for debugging and prompt engineering
  const { logFluxPromptSent } = await import('../utils/telemetry');
  logFluxPromptSent(recipeTitle, enhancedPrompt, {
    width: 1024,
    height: 1024,
    prompt_upsampling: true,
    output_format: 'jpeg',
  });
  
  const result = await generateFluxImage(enhancedPrompt, {
    width: 1024,
    height: 1024,
    prompt_upsampling: true, // Enhance prompt for better results
    output_format: 'jpeg',
  }, userId, recipeId);

  // NOTE: Usage logging moved to high-level callers (generateRecipeImageWithQuotaCheck, regenerateRecipeImage)
  // to avoid duplicate billing when this function is called from multiple code paths

  return result;
}
