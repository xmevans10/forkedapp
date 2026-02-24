/**
 * Image Prompt Generation for Flux
 * Generates style-specific prompts for food photography using Art Director approach
 * Shared between services/flux.ts, scripts, and Supabase Edge Functions
 */

export function generateStyleBasedImagePrompt(recipeTitle: string, style: string): string {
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
      background: 'Natural kitchen setting with wooden surfaces, subway tiles, or stone countertops',
      aesthetic: 'Realistic illustrated food art with natural textures and authentic details. Professional yet approachable presentation.',
      composition: 'Centered, realistic illustrated composition with natural proportions',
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
    return `Realistic food illustration: ${recipeTitle}

STYLE: Realistic illustrated food art with natural textures and authentic details
TECHNIQUE: Detailed illustration with realistic proportions, natural colors, and lifelike representation

COMPOSITION:
|- Natural kitchen background with wooden surfaces, subway tiles, or stone countertops
|- Dish depicted with realistic proportions and authentic appearance
|- Natural color palette with realistic food colors and textures
|- Realistic food styling with proper ingredient placement
|- Authentic kitchen setting with subtle background elements
|- Professional yet approachable presentation

LIGHTING:
|- Natural window lighting with soft, realistic shadows
|- Gentle highlights and dimensional shading
|- Realistic depth and texture rendering
|- Natural color temperature and lighting quality
|- Soft shadows that enhance realism

VISUAL ELEMENTS:
|- The dish as the main subject with realistic detail
|- Supporting ingredients arranged naturally around the dish
|- Natural kitchen props and serving surfaces
|- Wooden cutting boards, ceramic plates, or appropriate serving vessels
|- Subtle background elements suggesting a real kitchen environment
|- Realistic textures: wood grain, fabric, ceramic, food surfaces

SAFEGUARDS:
|- NO TEXT, LABELS, OR UI ELEMENTS
|- NO WATERMARKS, LOGOS, OR BUTTONS
|- NO OVERLAYS OR SOCIAL MEDIA INTERFACE ELEMENTS
|- NO "SHOP" OR "BUY" BUTTONS
|- SHARP, CLEAN FOOD PRESENTATION WITHOUT ANY GRAPHICAL OVERLAYS

OUTPUT: Realistic food illustration with natural kitchen setting, authentic and appetizing`;
  }

  if (style === 'disposable-camera') {
    return `Disposable camera snapshot: ${recipeTitle}

MEDIUM: Vintage 1990s point-and-shoot film photography, 35mm disposable camera
AESTHETIC: Nostalgic, grainy, imperfect, authentic disposable camera quality

FILM CHARACTERISTICS:
|- Heavy grain and noise throughout image
|- Washed out, faded color palette with color shifts
|- Light leaks in corners (yellow, green, or pink tints)
|- Vignetting around edges with darkened corners
|- Soft focus and slightly blurry areas
|- Uneven exposure and color casting
|- Visible date stamp in corner (format: MM/DD/YY)

COMPOSITION:
|- Off-center, casual snapshot framing (not perfectly composed)
|- Imperfect white balance (warm or cool color cast)
|- Slightly crooked or tilted horizon
|- Random subject placement, not centered
|- Accidental reflection or finger near edge possible

LIGHTING:
|- Inconsistent, natural indoor or outdoor lighting
|- Flat, unflattering light quality
|- No professional fill lighting or softboxes
|- Shadow and highlight clipping
|- Color temperature shifts

PROPS & SETTING:
|- Casual home kitchen or outdoor picnic setting
|- Authentic vintage 1990s background elements
|- Worn, lived-in surface textures
|- Real household items scattered around
|- No styled or artificial elements

SAFEGUARDS:
|- NO TEXT, LABELS, OR UI ELEMENTS
|- NO WATERMARKS, LOGOS, OR BUTTONS
|- NO OVERLAYS OR SOCIAL MEDIA INTERFACE ELEMENTS
|- NO "SHOP" OR "BUY" BUTTONS

OUTPUT: Authentic 1990s disposable camera photo, imperfect and wonderfully nostalgic`;
  }

  if (style === 'sketchbook') {
    return `Detailed pencil sketch: ${recipeTitle}

MEDIUM: Graphite pencil drawing on textured paper, sketchbook page
TECHNIQUE: Hand-drawn, detailed line work with careful shading and crosshatching

DRAWING STYLE:
|- Realistic detailed pencil rendering of the dish
|- Visible pencil strokes and hatching lines
|- Detailed crosshatching for shadows and depth
|- Varied line weights (thicker outlines, lighter detail lines)
|- Careful attention to texture (fabric weave, surface texture, ingredient detail)

COMPOSITION:
|- Centered dish occupying 60-70% of the page
|- Sketched background with light detail work
|- Annotations or recipe notes visible around edges
|- Page edges and paper texture visible
|- Slight wear marks, smudges, or eraser marks authentic to sketchbook

SHADING:
|- Gradual tonal transitions using pencil shading
|- Significant shadow areas rendered with crosshatching
|- Careful highlight preservation (white paper showing through)
|- Dimensional, sculptural quality to the rendering
|- Deep shadow areas with layered hatching

DETAILS:
|- Meticulous ingredient detail and textures
|- Careful rendering of food surfaces and contours
|- Realistic material representation (glossy, matte, translucent)
|- Subtle background elements suggesting kitchen setting
|- Sketch lines and construction marks visible

SAFEGUARDS:
|- NO TEXT, LABELS, OR UI ELEMENTS
|- NO WATERMARKS, LOGOS, OR BUTTONS
|- NO OVERLAYS OR SOCIAL MEDIA INTERFACE ELEMENTS
|- NO "SHOP" OR "BUY" BUTTONS

OUTPUT: Beautiful detailed pencil sketch, perfect for fine art food illustration`;
  }

  if (style === 'polaroid') {
    return `Polaroid instant photograph: ${recipeTitle}

MEDIUM: Instant film photography, Fujifilm Instax or Polaroid format
AESTHETIC: Nostalgic 1980s instant camera aesthetic, authentic Polaroid look

FILM CHARACTERISTICS:
|- Characteristic thick white Polaroid borders on all sides
|- Slightly faded and desaturated color palette
|- Warm color cast with slight color shifts
|- Slight soft focus and gentle vignetting
|- Grainy texture typical of instant film
|- Subtle light leaks or color variations

COMPOSITION:
|- Casual, centered composition
|- Subject filling most of frame but with significant white border
|- Natural, relaxed styling suggesting spontaneous capture
|- Slight imperfections or color shifts authentic to instant film
|- Composition slightly off-center within the white border

LIGHTING:
|- Natural, slightly warm lighting
|- Soft, diffused light quality
|- No harsh shadows or dramatic contrast
|- Warm color temperature throughout
|- Gentle, nostalgic light quality

SETTING:
|- Casual home kitchen or dining setting
|- Simple, authentic background
|- Vintage 1980s aesthetic and styling
|- Real household items or simple props
|- No over-styled or artificial elements

SAFEGUARDS:
|- NO TEXT, LABELS, OR UI ELEMENTS
|- NO WATERMARKS, LOGOS, OR BUTTONS
|- NO OVERLAYS OR SOCIAL MEDIA INTERFACE ELEMENTS
|- NO "SHOP" OR "BUY" BUTTONS

OUTPUT: Authentic 1980s instant Polaroid photograph, nostalgic and charming`;
  }

  if (style === 'watercolor') {
    return `Watercolor food illustration: ${recipeTitle}

MEDIUM: Watercolor on paper, artistic food illustration
TECHNIQUE: Soft painted technique with flowing colors and blended transitions

PAINTING STYLE:
|- Soft, flowing watercolor washes
|- Blended colors transitioning smoothly into each other
|- Visible brushstrokes and paint texture
|- Watercolor blooms and organic color mixing
|- Transparency and layering effects

COLOR PALETTE:
|- Soft, artistic color choices (not photorealistic)
|- Color harmonies and intentional palette choices
|- Gentle color gradations and transitions
|- Slightly desaturated or artistic color interpretation
|- Natural, organic color mixing visible

COMPOSITION:
|- Centered dish with artistic negative space
|- Suggested background rather than detailed rendering
|- Focus on the main subject with loose background
|- Artistic framing and composition choices
|- Paper texture visible in some areas

DETAILS:
|- Simplified representation of ingredients
|- Focus on color and form rather than photorealism
|- Fluid, artistic detail work
|- Suggested texture rather than exact rendering
|- Artistic interpretation of the dish

AESTHETIC:
|- Dreamy, artistic, and whimsical
|- Sophisticated yet approachable
|- Perfect for food blogs, cookbooks, and art prints
|- Combines realism with artistic interpretation

SAFEGUARDS:
|- NO TEXT, LABELS, OR UI ELEMENTS
|- NO WATERMARKS, LOGOS, OR BUTTONS
|- NO OVERLAYS OR SOCIAL MEDIA INTERFACE ELEMENTS
|- NO "SHOP" OR "BUY" BUTTONS

OUTPUT: Beautiful watercolor food illustration, dreamy and artistic`;
  }

  if (style === 'vintage') {
    return `1970s retro food photography: ${recipeTitle}

MEDIUM: 1970s color film photography, magazine-style food photography
AESTHETIC: Nostalgic 1970s food magazine aesthetic, warm color palette

FILM & PROCESSING:
|- Warm color grading with yellows and oranges
|- Slightly muted, desaturated color palette
|- Slight color shifts and grain typical of 1970s film
|- Warm light temperature throughout
|- Subtle vignetting around edges

COMPOSITION:
|- Centered, classic food photography composition
|- Generous negative space and styling elements
|- Serving dish or plate as focal point
|- Complementary props and background elements
|- Professional but relaxed styling

STYLING:
|- Authentic 1970s serving dishes and props
|- Earth tones, orange, avocado, and harvest colors
|- Wood surfaces or vintage linens
|- Period-appropriate food styling
|- Artistic plating and arrangement

LIGHTING:
|- Warm, diffused natural light
|- Soft shadows and gentle contrast
|- Golden hour or warm indoor lighting quality
|- Professional but not overly dramatic
|- Emphasizes warm tones and texture

BACKGROUND:
|- 1970s kitchen or dining setting
|- Warm-toned surfaces and textures
|- Vintage props and decorative elements
|- Suggests warm, approachable comfort food era
|- Sophisticated yet homey aesthetic

SAFEGUARDS:
|- NO TEXT, LABELS, OR UI ELEMENTS
|- NO WATERMARKS, LOGOS, OR BUTTONS
|- NO OVERLAYS OR SOCIAL MEDIA INTERFACE ELEMENTS
|- NO "SHOP" OR "BUY" BUTTONS

OUTPUT: Authentic 1970s food magazine photograph, warm and nostalgic`;
  }

  if (style === 'minimalist') {
    return `Minimalist food photography: ${recipeTitle}

AESTHETIC: Clean, simple, minimalist approach with maximum impact from simplicity
PHILOSOPHY: "Less is more" - focus entirely on the dish with zero distractions

COMPOSITION:
|- Perfectly centered dish on clean background
|- Enormous negative space (70%+ of frame)
|- No props, garnishes, or supporting elements
|- Maximum whitespace surrounding the subject
|- Completely clean, uncluttered frame

BACKGROUND:
|- Pure white or very light neutral surface
|- Perfectly uniform, no texture or variation
|- No shadows or gradations on background
|- Absolute cleanliness and sterility
|- High-key, bright background

LIGHTING:
|- Bright, even, diffused studio lighting
|- Zero shadows on background
|- Soft light emphasizing form without drama
|- Clean, professional, clinical lighting
|- Focus on the dish itself, not light effects

STYLING:
|- The dish alone, no plating garnish
|- No supporting elements whatsoever
|- Clean, simple plate or serving vessel
|- Absolute absence of decoration
|- Pure focus on the food item

DISH PRESENTATION:
|- Impeccably plated but simple
|- Clean lines and geometric form
|- Textural interest from the food itself
|- Emphasizes ingredients and colors
|- Allows the food to be the sole focus

SAFEGUARDS:
|- NO TEXT, LABELS, OR UI ELEMENTS
|- NO WATERMARKS, LOGOS, OR BUTTONS
|- NO OVERLAYS OR SOCIAL MEDIA INTERFACE ELEMENTS
|- NO "SHOP" OR "BUY" BUTTONS

OUTPUT: Ultra-clean minimalist food photograph, pure and sophisticated`;
  }

  // Default prompt for other styles
  // Start with recipe title to ensure Flux prioritizes the correct dish
  const prompt = `${recipeTitle}

LAYOUT:
|- View: ${styleConfig.view}
|- Background: ${styleConfig.background}
|- Lighting: Natural window lighting with soft diffusion, creating gentle highlights and shadows
|- Style: Photorealistic, appetizing, professional food photography aesthetic
|- Shadows: Soft and dimensional, enhancing depth and texture
|- Focus: Sharp focus on the dish with slight background blur
|- Depth: Shallow depth of field emphasizing the main dish
|- Balance: Equal negative space on all sides of the dish for perfect composition

COMPOSITION:
|- Primary Subject: Dish centered in frame, occupying 60-70% of image area
|- Balance: Equal negative space on all sides of the dish
|- Rule of Thirds: Main focal point at center intersection
|- Symmetry: Balanced composition with dish as clear focal point
|- Orientation: Dish positioned at center of frame, not off to sides
|- Centering: Subject perfectly centered both horizontally and vertically

DISH:
|- Presentation: Artfully plated with attention to color, texture, and composition
|- Plate: Appropriate dishware for the style (rustic, elegant, casual, or modern)
|- Contents: ${recipeTitle} with visible key ingredients
|- Arrangement: Thoughtfully composed to showcase the dish's best qualities
|- Garnish: Fresh herbs or complementary garnish that enhances visual appeal
|- Temperature: Steam or freshness indicators if appropriate

ENVIRONMENT:
|- Surface: ${styleConfig.background}
|- Props: Complementary ingredients, utensils, or serving pieces that tell the dish's story
|- Aesthetic: ${styleConfig.aesthetic}
|- Action: Natural styling that suggests the dish is ready to be enjoyed

CAMERA:
|- Framing: Medium shot with dish centered and occupying 60-70% of frame
|- Positioning: Subject centered both horizontally and vertically
|- Focus: Main dish in sharp focus with artistic bokeh in background
|- Angle: 45-degree angle from directly above, maintaining centered composition
|- Centering: Perfectly centered composition with equal space on all sides

SAFEGUARDS:
|- NO TEXT, LABELS, OR UI ELEMENTS
|- NO WATERMARKS, LOGOS, OR BUTTONS
|- NO OVERLAYS OR SOCIAL MEDIA INTERFACE ELEMENTS
|- NO "SHOP" OR "BUY" BUTTONS
|- SHARP, CLEAN FOOD PRESENTATION WITHOUT ANY GRAPHICAL OVERLAYS
`;

  return prompt;
}
