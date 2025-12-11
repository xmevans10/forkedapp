/**
 * Image Prompt Generation for Flux
 * Generates style-specific prompts for food photography using Art Director approach
 * Shared between services/flux.ts, scripts, and Supabase Edge Functions
 */

export function generateStyleBasedImagePrompt(recipeTitle: string, style: string): string {
  // Map styles to aesthetic choices with composition rules (only the 5 supported styles)
  const styleMap: Record<string, { view: string; background: string; aesthetic: string; composition: string }> = {
    classic: {
      view: 'dramatic 45-degree hero with crisp highlights',
      background: 'Spotless studio white sweep or luxe neutral surface',
      aesthetic: 'High-polish, competition-level plating with bold contrast and sheen.',
      composition: 'Hero-forward, edge-to-edge appetite appeal with disciplined symmetry',
    },
    cartoon: {
      view: 'dynamic 45-degree with playful parallax',
      background: 'Warm, storybook kitchen scene with tactile wood and tile textures',
      aesthetic: 'Hyper-illustrated, vibrant strokes, boosted saturation, lively outlines; still believable food proportions.',
      composition: 'Boldly centered, exaggerated clarity with chunky shading and crisp edges',
    },
    magazine: {
      view: 'luxury three-quarter overhead hero, rule-of-thirds spotlight',
      background: 'Editorial set with airy neutrals, restrained luxe props, gentle gradients',
      aesthetic: 'Runway-grade food styling, razor focus on garnish details, silky bokeh.',
      composition: 'Magazine spread drama: off-center hero, sweeping negative space, couture prop minimalism',
    },
    'oil-painting': {
      view: '45-degree chiaroscuro tableau with theatrical depth',
      background: 'Deep velvet tabletop with heavy patina and moody darkness',
      aesthetic: 'Sumptuous oil paint strokes, glowing warms, dramatic shadow sculpting, patina-rich texture.',
      composition: 'Baroque still-life framing, layered foreground/background, vignetted drama',
    },
    minimalist: {
      view: 'surgical 45-degree with extreme negative space',
      background: 'Seamless pure-white cyclorama or ultra-light neutral plane',
      aesthetic: 'Hyper-clean, high-key minimalism; zero clutter, clinical precision.',
      composition: 'Laser-centered plating, ruthless whitespace dominance, immaculate edges',
    },
  };

  const styleConfig = styleMap[style] || styleMap.classic;
  
  // Generate style-specific prompts with unique structures for each artistic approach
  if (style === 'cartoon') {
    return `Realistic food illustration: ${recipeTitle}

STYLE: Hyper-vivid illustrated food art with boosted saturation, crisp outlines, tactile strokes
TECHNIQUE: Layered shading, bold color pops, believable proportions with stylized clarity

COMPOSITION:
|- Cozy storybook kitchen: warm wood, bright tiles, inviting countertop
|- Dish stays realistic in shape but vibrant in color and texture
|- Saturated palette with glossy highlights on sauces and fresh produce
|- Confident ingredient placement with playful but tidy styling
|- Background props stay subtle to keep hero dish dominant
|- Approachable, energetic, editorial-illustration feel

LIGHTING:
|- Golden-hour window glow; soft but directional shadows
|- Punchy highlights on moist and glossy surfaces
|- Depth-rich shading to carve shapes; avoid flat fill
|- Warm-neutral color temperature to preserve appetite appeal
|- Shadows stay soft-edged to keep the illustrated warmth

VISUAL ELEMENTS:
|- Hero dish dominates; crisp edges and juicy micro-details
|- Supporting ingredients nestled naturally, no clutter
|- Warm wood boards, ceramic plates, friendly serveware
|- Gentle kitchen hints in the back; no busy scenes
|- Textures pop: wood grain, linen weave, glossy glazes

OUTPUT: Vivid, appetizing food illustration with playful energy and real-world plausibility`;
  }
  
  if (style === 'minimalist') {
    return `Minimalist food photograph: ${recipeTitle}

AESTHETIC: Hyper-minimal, gallery-clean, ruthless whitespace dominance.
VIEW: Surgical 45-degree with balanced but expansive negative space.

COMPOSITION:
|- Needle-centered dish with 60%+ negative space; zero clutter
|- No props beyond the plate; nothing touches the margins
|- Plate rims pristine; garnish micro-dosed for precision

BACKGROUND:
|- Seamless pure white or ultra-light neutral plane
|- No visible texture or gradients; pristine cyclorama feel

LIGHTING:
|- Blindingly clean, even diffusion; soft, barely-there shadows
|- No harsh contrast; edges feather gently

OUTPUT: Surgical, high-key minimalist food photograph with gallery-level restraint`;
  }

  if (style === 'magazine') {
    return `Editorial food magazine photo: ${recipeTitle}

STYLE: Luxury editorial, print-cover caliber; couture styling and knife-edge focus.
VIEW: Elevated three-quarter overhead, rule-of-thirds hero spotlight.
BACKGROUND: Airy neutral set, barely-there luxe props, whisper-soft gradients.

COMPOSITION:
|- Off-center hero with generous negative space for masthead feel
|- Props are couture-small: linen fold, a single ramekin, curated flatware
|- Cinematic shallow depth; laser focus on garnish and sauce sheen

LIGHTING:
|- Soft but directional key; gentle wrap fill
|- Controlled, glossy highlights on sauces and glazes
|- Graceful falloff for sculpted depth; no harsh edges

OUTPUT: Polished, dramatic editorial hero ready for a cover spread`;
  }

  if (style === 'oil-painting') {
    return `Oil painting still life: ${recipeTitle}

STYLE: Sumptuous oil masterwork: thick impasto strokes, glowing warms, patina-rich shadows.
VIEW: 45-degree still-life tableau evoking Dutch masters.
BACKGROUND: Dark, moody velvet backdrop with aged tabletop and draped fabric.

COMPOSITION:
|- Hero dish centered with baroque balance and layered depth
|- Foreground/ background stacking to create theatrical depth
|- Soft vignette, falloff into delicious darkness

LIGHTING:
|- Dramatic chiaroscuro; molten warm highlights against deep shadow
|- Painterly, feathered shadows; no modern hard cuts
|- Rich midtones with aged varnish glow

OUTPUT: Painterly, opulent still-life that feels museum-ready`;
  }

  // Default prompt for other styles (leaner, faster to transmit)
  const prompt = `${recipeTitle}

VIEW: ${styleConfig.view}; ${styleConfig.aesthetic}
BACKGROUND: ${styleConfig.background}
LIGHTING: Soft natural with gentle highlights; no harsh shadows.

COMPOSITION:
|- Dish centered, 60-70% of frame with balanced negative space
|- Sharp focus on dish, shallow depth of field for background
|- Clean symmetry; allow subtle rule-of-thirds variation

PLATING:
|- ${recipeTitle} with visible key ingredients; clean plate edges
|- Plate choice matches style; simple garnish only
|- Utensils: at most one fork, one spoon, one knife; no sets or multiples

ENVIRONMENT:
|- Surface: ${styleConfig.background}
|- Props: minimal supporting ingredients; avoid clutter
|- Action: ready-to-serve styling

AVOID:
|- Busy backgrounds, borders, duplicate utensils, harsh contrast`;

  return prompt;
}
